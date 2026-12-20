import { Transaction } from "sequelize";
import { sequelize } from "../config/database";
import { getPositiveIntegerEnvironmentVariable } from "../config/environment";
import { createNotificationWithPushJob } from "./notificationService";
import {
  decodeSupportCursor, encodeSupportCursor, requireSupportBoardMode, SupportBoardError, SupportModerationReason, supportAuthorUnavailable,
  supportPostNotFound, validatePublicSupportContent,
} from "./supportBoardPolicy";
import {
  executeSupportSql, getSupportPostAuthor, lockSupportAccounts, requireActiveSupportAccount,
  supportCursorTimestamp, supportRow, supportRows,
} from "./supportBoardStore";

type PostAction = "REVIEW" | "APPROVE" | "HIDE_POST" | "CLOSE";
type ModerationAction = PostAction | "REPLY" | "HIDE_REPLY" | "RESOLVE_REPORT" | "DISMISS_REPORT" | "RESTRICT" | "UNRESTRICT";
type SupportOperator = string | { user_id: string };

function operatorRequired(): SupportBoardError {
  return new SupportBoardError(403, "SUPPORT_OPERATOR_REQUIRED", "운영 권한이 필요합니다.");
}

async function recordAction(
  operator_id: string, object_id: string, action: ModerationAction, reason_code: SupportModerationReason,
  transaction: Transaction,
) {
  await executeSupportSql(`
    INSERT INTO support_moderation_actions (operator_id, object_id, action, reason_code)
    VALUES (:operator_id, :object_id, :action, :reason_code)
  `, { operator_id, object_id, action, reason_code }, transaction);
}

export async function findSupportOperator(os_username: string): Promise<string> {
  const result = await supportRow<{ operator_id: string }>(`
    SELECT o.operator_id
    FROM public.support_board_operators o
    LEFT JOIN public.users u ON u.user_id = o.operator_user_id
    WHERE o.os_username = :os_username AND o.db_role = current_user AND o.enabled
      AND (o.operator_user_id IS NULL OR u.account_status = 'ACTIVE')
  `, { os_username });
  if (!result) throw operatorRequired();
  return result.operator_id;
}

export async function findAppSupportOperator(user_id: string, transaction?: Transaction): Promise<string | undefined> {
  const operator = await supportRow<{ operator_id: string }>(`
    SELECT o.operator_id
    FROM public.support_board_operators o
    JOIN public.users u ON u.user_id = o.operator_user_id
    WHERE o.operator_user_id = :user_id AND o.enabled AND u.account_status = 'ACTIVE'
  `, { user_id }, transaction);
  return operator?.operator_id;
}

export async function requireAppSupportOperator(user_id: string, transaction?: Transaction): Promise<string> {
  const operator_id = await findAppSupportOperator(user_id, transaction);
  if (!operator_id) throw operatorRequired();
  return operator_id;
}

export async function listAppSupportPosts(
  scope: "queue" | "all", { cursor, limit }: { cursor?: string; limit: number },
) {
  const cursor_scope = `admin:${scope}`;
  const after = decodeSupportCursor(cursor, cursor_scope);
  const rows = await supportRows<{
    post_id: string; title: string; category: string; author_label: string; publication_status: string;
    workflow_status: string; created_at: Date; published_at: Date | null; cursor_at: string;
  }>(`
    SELECT p.post_id, p.title, p.category, '익명' AS author_label, p.publication_status, p.workflow_status, p.created_at, p.published_at,
      ${supportCursorTimestamp("p.created_at")} AS cursor_at
    FROM support_posts p JOIN users u ON u.user_id = p.author_user_id AND u.account_status = 'ACTIVE'
    WHERE p.publication_status <> 'WITHDRAWN'
      AND (:all_posts OR p.publication_status = 'PENDING' OR p.workflow_status IN ('RECEIVED', 'IN_REVIEW'))
      AND (:at IS NULL OR (p.created_at, p.post_id) < (CAST(:at AS timestamptz), CAST(:id AS uuid)))
    ORDER BY p.created_at DESC, p.post_id DESC LIMIT :limit
  `, { all_posts: scope === "all", at: after?.at ?? null, id: after?.id ?? null, limit: limit + 1 });
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items: items.map(({ cursor_at: _cursor_at, ...post }) => post),
    next_cursor: rows.length > limit && last ? encodeSupportCursor(cursor_scope, last.cursor_at, last.post_id) : null,
  };
}

export async function readAppSupportThread(post_id: string) {
  const post = await supportRow(`
    SELECT p.post_id, p.title, p.body, p.category, '익명' AS author_label,
      p.publication_status, p.workflow_status, p.created_at, p.published_at
    FROM support_posts p JOIN users u ON u.user_id = p.author_user_id AND u.account_status = 'ACTIVE'
    WHERE p.post_id = :post_id AND p.publication_status <> 'WITHDRAWN'
  `, { post_id });
  if (!post) throw supportPostNotFound();
  const replies = await supportRows(`
    SELECT reply_id, author_kind, CASE WHEN author_kind = 'AUTHOR' THEN '익명' ELSE '개발자' END AS author_label,
      audience, body, created_at
    FROM support_replies WHERE post_id = :post_id AND hidden_at IS NULL
    ORDER BY created_at DESC, reply_id DESC LIMIT 101
  `, { post_id });
  return { post, replies: replies.slice(0, 100).reverse(), has_older_replies: replies.length > 100 };
}

export async function listSupportQueue() {
  const queue = await supportRows(`
    SELECT p.post_id, p.category, p.publication_status, p.workflow_status, p.created_at,
      count(*) OVER ()::int AS queue_size
    FROM support_posts p JOIN users u ON u.user_id = p.author_user_id AND u.account_status = 'ACTIVE'
    WHERE p.publication_status = 'PENDING' OR p.workflow_status IN ('RECEIVED', 'IN_REVIEW')
    ORDER BY p.created_at, p.post_id LIMIT 50
  `);
  const reports = await supportRows(`
    SELECT report_id, post_id, reply_id, target, reason, created_at, count(*) OVER ()::int AS queue_size
    FROM support_reports WHERE status = 'OPEN' ORDER BY created_at, report_id LIMIT 50
  `);
  return { queue, reports };
}

export async function inspectSupportPost(post_id: string) {
  const post = await supportRow(`
    SELECT post_id, title, body, category, publication_status, workflow_status, created_at, published_at
    FROM support_posts WHERE post_id = :post_id
  `, { post_id });
  if (!post) throw supportPostNotFound();
  const replies = await supportRows(`
    SELECT reply_id, author_kind, audience, body, created_at, hidden_at FROM support_replies
    WHERE post_id = :post_id ORDER BY created_at, reply_id LIMIT 100
  `, { post_id });
  return { post, replies };
}

interface OperatorPost {
  author_user_id: string | null;
  publication_status: string;
  workflow_status: string;
  title: string;
  body: string;
}

async function lockOperatorPost(post_id: string, transaction: Transaction, active_author = false, user_id?: string) {
  let author_id: string | null | undefined;
  if (user_id) {
    const author = await getSupportPostAuthor(post_id, transaction);
    const accounts = await lockSupportAccounts(author ? [user_id, author] : [user_id], transaction);
    requireActiveSupportAccount(accounts, user_id);
    author_id = accounts.find((account) => account.user_id === author && account.account_status === "ACTIVE")?.user_id;
  } else if (active_author) {
    const author = await supportRow<{ user_id: string | null }>(`
      SELECT public.support_lock_active_post_author(:post_id) AS user_id
    `, { post_id }, transaction);
    author_id = author?.user_id;
  }
  const post = await supportRow<OperatorPost>(`
    SELECT author_user_id, publication_status, workflow_status, title, body
    FROM support_posts WHERE post_id = :post_id FOR UPDATE
  `, { post_id }, transaction);
  if (!post) throw supportPostNotFound();
  if (active_author && (!author_id || author_id !== post.author_user_id)) {
    throw supportAuthorUnavailable();
  }
  return post;
}

function invalidTransition(): SupportBoardError {
  return new SupportBoardError(409, "SUPPORT_STATE_CONFLICT", "현재 상태에서는 이 운영 작업을 할 수 없습니다.");
}

export async function moderateSupportPost(
  operator: SupportOperator, post_id: string, action: PostAction, reason_code: SupportModerationReason,
) {
  if (action === "APPROVE") requireSupportBoardMode(true);
  return sequelize.transaction(async (transaction) => {
    const user_id = typeof operator === "string" ? undefined : operator.user_id;
    const post = await lockOperatorPost(post_id, transaction, action === "APPROVE" || action === "REVIEW", user_id);
    const operator_id = typeof operator === "string" ? operator : await requireAppSupportOperator(operator.user_id, transaction);
    if (post.publication_status === "WITHDRAWN") throw supportPostNotFound();

    let publication_status = post.publication_status;
    let workflow_status = post.workflow_status;
    switch (action) {
      case "REVIEW":
        if (post.workflow_status === "IN_REVIEW") return;
        if (post.workflow_status !== "RECEIVED") throw invalidTransition();
        workflow_status = "IN_REVIEW";
        break;
      case "APPROVE":
        if (post.publication_status === "PUBLISHED") return;
        if (post.publication_status !== "PENDING") throw invalidTransition();
        validatePublicSupportContent(post.title, post.body);
        publication_status = "PUBLISHED";
        break;
      case "HIDE_POST":
        if (post.publication_status === "HIDDEN") return;
        if (post.publication_status !== "PENDING" && post.publication_status !== "PUBLISHED") throw invalidTransition();
        publication_status = "HIDDEN";
        break;
      case "CLOSE":
        if (post.workflow_status === "CLOSED") return;
        workflow_status = "CLOSED";
        break;
    }
    await executeSupportSql(`
      UPDATE support_posts SET publication_status = :publication_status, workflow_status = :workflow_status,
        published_at = CASE WHEN :action = 'APPROVE' THEN statement_timestamp() ELSE published_at END,
        updated_at = statement_timestamp() WHERE post_id = :post_id
    `, { post_id, publication_status, workflow_status, action }, transaction);
    await recordAction(operator_id, post_id, action, reason_code, transaction);
  });
}

export function sendOfficialSupportReply(
  operator: SupportOperator, post_id: string, body: string, audience: "OWNER_ONLY" | "BOARD", request_key?: string,
) {
  requireSupportBoardMode(true);
  return sequelize.transaction(async (transaction) => {
    const user_id = typeof operator === "string" ? undefined : operator.user_id;
    const post = await lockOperatorPost(post_id, transaction, true, user_id);
    const operator_id = typeof operator === "string" ? operator : await requireAppSupportOperator(operator.user_id, transaction);
    if (post.workflow_status === "CLOSED" || post.publication_status === "WITHDRAWN") throw invalidTransition();
    if (audience === "BOARD") {
      if (post.publication_status !== "PUBLISHED") throw invalidTransition();
      validatePublicSupportContent(body);
    }
    const values = { post_id, operator_id, audience, body };
    const reply = request_key ? await supportRow<{ reply_id: string }>(`
      INSERT INTO support_replies (reply_id, post_id, author_kind, operator_id, audience, body)
      VALUES (:request_key, :post_id, 'DEVELOPER', :operator_id, :audience, :body)
      ON CONFLICT (reply_id) DO NOTHING RETURNING reply_id
    `, { ...values, request_key }, transaction) : (await supportRow<{ reply_id: string }>(`
      INSERT INTO support_replies (post_id, author_kind, operator_id, audience, body)
      VALUES (:post_id, 'DEVELOPER', :operator_id, :audience, :body) RETURNING reply_id
    `, values, transaction))!;
    if (!reply) {
      const same_reply = await supportRow<{ reply_id: string }>(`
        SELECT reply_id FROM support_replies
        WHERE reply_id = :request_key AND post_id = :post_id AND author_kind = 'DEVELOPER'
          AND operator_id = :operator_id AND audience = :audience AND body = :body
      `, { ...values, request_key: request_key! }, transaction);
      if (same_reply) return same_reply;
      throw new SupportBoardError(409, "SUPPORT_IDEMPOTENCY_CONFLICT", "같은 요청 키로 다른 답변을 보낼 수 없습니다.");
    }
    await executeSupportSql(`
      UPDATE support_posts SET workflow_status = 'ANSWERED', updated_at = statement_timestamp() WHERE post_id = :post_id
    `, { post_id }, transaction);
    await recordAction(operator_id, reply.reply_id, "REPLY", "REVIEWED", transaction);
    if (user_id && post.author_user_id && post.author_user_id !== user_id) {
      await createNotificationWithPushJob({
        user_id: post.author_user_id,
        notification_type: "SUPPORT_REPLY",
        title: "문의에 답변이 등록됐어요",
        body: "문의 게시판의 ‘내 문의’에서 확인해 주세요.",
        payload: { post_id, reply_id: reply.reply_id },
      }, transaction);
    }
    return reply;
  });
}

export function hideSupportReply(operator_id: string, post_id: string, reply_id: string, reason_code: SupportModerationReason) {
  return sequelize.transaction(async (transaction) => {
    await lockOperatorPost(post_id, transaction);
    const reply = await supportRow<{ hidden_at: Date | null }>(`
      SELECT hidden_at FROM support_replies WHERE post_id = :post_id AND reply_id = :reply_id
    `, { post_id, reply_id }, transaction);
    if (!reply) throw supportPostNotFound();
    if (reply.hidden_at) return;
    await executeSupportSql(`
      UPDATE support_replies SET hidden_at = statement_timestamp() WHERE reply_id = :reply_id
    `, { reply_id }, transaction);
    await recordAction(operator_id, reply_id, "HIDE_REPLY", reason_code, transaction);
  });
}

export function resolveSupportReport(
  operator_id: string, report_id: string, status: "RESOLVED" | "DISMISSED", reason_code: SupportModerationReason,
) {
  return sequelize.transaction(async (transaction) => {
    const report = await supportRow<{ status: string }>(`
      SELECT status FROM support_reports WHERE report_id = :report_id FOR UPDATE
    `, { report_id }, transaction);
    if (!report) throw new SupportBoardError(404, "SUPPORT_REPORT_NOT_FOUND", "신고를 찾을 수 없습니다.");
    if (report.status === status) return;
    if (report.status !== "OPEN") throw invalidTransition();
    await executeSupportSql(`
      UPDATE support_reports SET status = :status, resolved_at = statement_timestamp() WHERE report_id = :report_id
    `, { report_id, status }, transaction);
    await recordAction(operator_id, report_id, status === "RESOLVED" ? "RESOLVE_REPORT" : "DISMISS_REPORT", reason_code, transaction);
  });
}

export function setSupportRestriction(
  operator_id: string, post_id: string, hours: number | null, reason_code: SupportModerationReason,
) {
  return sequelize.transaction(async (transaction) => {
    const post = await lockOperatorPost(post_id, transaction, true);
    const user_id = post.author_user_id!;
    if (hours === null) {
      const removed = await supportRow<{ restriction_id: string }>(`
        DELETE FROM support_write_restrictions WHERE user_id = :user_id RETURNING restriction_id
      `, { user_id }, transaction);
      if (removed) await recordAction(operator_id, removed.restriction_id, "UNRESTRICT", reason_code, transaction);
      return;
    }
    const restriction = (await supportRow<{ restriction_id: string }>(`
      INSERT INTO support_write_restrictions (user_id, expires_at)
      VALUES (:user_id, statement_timestamp() + make_interval(hours => :hours))
      ON CONFLICT (user_id) DO UPDATE SET expires_at = EXCLUDED.expires_at RETURNING restriction_id
    `, { user_id, hours }, transaction))!;
    await recordAction(operator_id, restriction.restriction_id, "RESTRICT", reason_code, transaction);
  });
}

export async function pruneSupportBoardData() {
  const report_days = getPositiveIntegerEnvironmentVariable("SUPPORT_BOARD_REPORT_RETENTION_DAYS", 0);
  const audit_days = getPositiveIntegerEnvironmentVariable("SUPPORT_BOARD_AUDIT_RETENTION_DAYS", 0);
  const sources = [
    { table: "support_idempotency_receipts", condition: "expires_at <= statement_timestamp()", days: 0 },
    { table: "support_write_rate_limits", condition: "expires_at <= statement_timestamp()", days: 0 },
    { table: "support_write_restrictions", condition: "expires_at <= statement_timestamp()", days: 0 },
  ];
  if (report_days > 0) sources.push({
    table: "support_reports",
    condition: "resolved_at <= statement_timestamp() - make_interval(days => :days)", days: report_days,
  });
  if (audit_days > 0) sources.push({
    table: "support_moderation_actions",
    condition: "created_at <= statement_timestamp() - make_interval(days => :days)", days: audit_days,
  });
  const deleted: Record<string, number> = {};
  for (const { table, condition, days } of sources) {
    const result = await supportRow<{ count: number }>(`
      WITH removed AS (
        DELETE FROM ${table} WHERE ctid IN (
          SELECT ctid FROM ${table} WHERE ${condition} LIMIT 1000 FOR UPDATE SKIP LOCKED
        ) RETURNING 1
      ) SELECT count(*)::int AS count FROM removed
    `, days ? { days } : {});
    deleted[table] = result!.count;
  }
  return deleted;
}
