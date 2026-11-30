import { Transaction } from "sequelize";
import { sequelize } from "../config/database";
import { getPositiveIntegerEnvironmentVariable } from "../config/environment";
import {
  requireSupportBoardMode, SupportBoardError, SupportModerationReason, supportAuthorUnavailable,
  supportPostNotFound, validatePublicSupportContent,
} from "./supportBoardPolicy";
import {
  executeSupportSql, getSupportPostAuthor, lockSupportAccounts, supportRow, supportRows,
} from "./supportBoardStore";

type PostAction = "REVIEW" | "APPROVE" | "HIDE_POST" | "CLOSE";
type ModerationAction = PostAction | "REPLY" | "HIDE_REPLY" | "RESOLVE_REPORT" | "DISMISS_REPORT" | "RESTRICT" | "UNRESTRICT";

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
    SELECT operator_id FROM support_board_operators
    WHERE os_username = :os_username AND db_role = current_user AND enabled
  `, { os_username });
  if (!result) throw new SupportBoardError(403, "SUPPORT_OPERATOR_REQUIRED", "운영 권한이 필요합니다.");
  return result.operator_id;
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

async function lockOperatorPost(post_id: string, transaction: Transaction, active_author = false) {
  const author_id = active_author ? await getSupportPostAuthor(post_id, transaction) : null;
  if (active_author) {
    if (!author_id) throw supportAuthorUnavailable();
    const accounts = await lockSupportAccounts([author_id], transaction);
    if (!accounts.some((account) => account.account_status === "ACTIVE")) throw supportAuthorUnavailable();
  }
  const post = await supportRow<OperatorPost>(`
    SELECT author_user_id, publication_status, workflow_status, title, body
    FROM support_posts WHERE post_id = :post_id FOR UPDATE
  `, { post_id }, transaction);
  if (!post) throw supportPostNotFound();
  if (active_author && post.author_user_id !== author_id) throw supportAuthorUnavailable();
  return post;
}

function invalidTransition(): SupportBoardError {
  return new SupportBoardError(409, "SUPPORT_STATE_CONFLICT", "현재 상태에서는 이 운영 작업을 할 수 없습니다.");
}

export async function moderateSupportPost(
  operator_id: string, post_id: string, action: PostAction, reason_code: SupportModerationReason,
) {
  if (action === "APPROVE") requireSupportBoardMode(true);
  return sequelize.transaction(async (transaction) => {
    const post = await lockOperatorPost(post_id, transaction, action === "APPROVE" || action === "REVIEW");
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
  operator_id: string, post_id: string, body: string, audience: "OWNER_ONLY" | "BOARD",
) {
  requireSupportBoardMode(true);
  return sequelize.transaction(async (transaction) => {
    const post = await lockOperatorPost(post_id, transaction, true);
    if (post.workflow_status === "CLOSED" || post.publication_status === "WITHDRAWN") throw invalidTransition();
    if (audience === "BOARD") {
      if (post.publication_status !== "PUBLISHED") throw invalidTransition();
      validatePublicSupportContent(body);
    }
    const reply = (await supportRow<{ reply_id: string }>(`
      INSERT INTO support_replies (post_id, author_kind, operator_id, audience, body)
      VALUES (:post_id, 'DEVELOPER', :operator_id, :audience, :body) RETURNING reply_id
    `, { post_id, operator_id, audience, body }, transaction))!;
    await executeSupportSql(`
      UPDATE support_posts SET workflow_status = 'ANSWERED', updated_at = statement_timestamp() WHERE post_id = :post_id
    `, { post_id }, transaction);
    await recordAction(operator_id, reply.reply_id, "REPLY", "REVIEWED", transaction);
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
