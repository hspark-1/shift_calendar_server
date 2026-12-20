import { createHash } from "node:crypto";
import { Transaction } from "sequelize";
import { sequelize } from "../config/database";
import { getSupportBoardMode, getSupportTerms } from "../config/supportBoard";
import {
  decodeSupportCursor, encodeSupportCursor, requireSupportBoardMode, SupportAudience,
  supportAuthorUnavailable, SupportBoardError, SupportCategory, supportPostNotFound,
  SupportReportReason, SupportReportTarget, validatePublicSupportContent,
} from "./supportBoardPolicy";
import {
  chargeSupportRateLimit, executeSupportSql, getSupportPostAuthor, last_support_reply,
  lockSupportAccounts, readSupportPost, requireActiveSupportAccount, SqlValues,
  support_public_condition, supportCursorTimestamp, SupportPostRow, supportRow, supportRows,
} from "./supportBoardStore";

interface PageInput { cursor?: string; limit: number }
type WriteOperation = "CREATE_POST" | "ADD_REPLY";

interface Receipt {
  request_hash: string;
  result_post_id: string;
  result_reply_id: string | null;
}

interface ReplyRow {
  reply_id: string;
  author_kind: "AUTHOR" | "DEVELOPER";
  audience: string;
  body: string;
  created_at: Date;
}

interface PostInput {
  category: SupportCategory;
  title: string;
  body: string;
  audience: SupportAudience;
}

type SupportPostSummary = Omit<SupportPostRow, "author_user_id" | "author_active" | "write_restricted" | "body">;

function postResponse(post: SupportPostSummary, mine: boolean) {
  const base = {
    post_id: post.post_id,
    category: post.category,
    title: post.title,
    author_label: "익명",
    published_at: post.published_at,
  };
  if (!mine) return base;
  return {
    ...base,
    requested_audience: post.requested_audience,
    publication_status: post.publication_status,
    workflow_status: post.workflow_status,
    created_at: post.created_at,
    updated_at: post.updated_at,
    last_developer_reply_at: post.last_developer_reply_at,
  };
}

function replyResponse(reply: ReplyRow, mine: boolean) {
  return {
    reply_id: reply.reply_id,
    author_kind: reply.author_kind,
    author_label: reply.author_kind === "AUTHOR" ? "익명" : "개발자",
    body: reply.body,
    created_at: reply.created_at,
    ...(mine ? { audience: reply.audience } : {}),
  };
}

function makePage<Row>(
  rows: Row[],
  limit: number,
  cursorFor: (row: Row) => string,
) {
  const items = rows.slice(0, limit);
  return { items, next_cursor: rows.length > limit ? cursorFor(items[items.length - 1]) : null };
}

async function userTransaction<T>(user_id: string, work: (transaction: Transaction) => Promise<T>): Promise<T> {
  return sequelize.transaction(async (transaction) => {
    const accounts = await lockSupportAccounts([user_id], transaction);
    requireActiveSupportAccount(accounts, user_id);
    return work(transaction);
  });
}

async function hasAcceptedTerms(user_id: string, version: string, transaction?: Transaction): Promise<boolean> {
  const row = await supportRow<{ accepted: boolean }>(`
    SELECT EXISTS (
      SELECT 1 FROM support_terms_acceptances WHERE user_id = :user_id AND version = :version
    ) AS accepted
  `, { user_id, version }, transaction);
  return row!.accepted;
}

export async function getSupportCapabilities(user_id: string) {
  const mode = getSupportBoardMode();
  const terms = mode === "OFF" ? null : getSupportTerms();
  return {
    mode,
    terms: terms ? { ...terms, accepted: await hasAcceptedTerms(user_id, terms.version) } : null,
  };
}

export async function acceptSupportTerms(user_id: string, version: string) {
  return userTransaction(user_id, async (transaction) => {
    if (getSupportTerms()?.version !== version) {
      throw new SupportBoardError(409, "SUPPORT_TERMS_UPDATED", "최신 게시판 이용 규칙을 확인해 주세요.");
    }
    await executeSupportSql(`
      INSERT INTO support_terms_acceptances (user_id, version) VALUES (:user_id, :version)
      ON CONFLICT (user_id, version) DO NOTHING
    `, { user_id, version }, transaction);
    return { version, accepted: true };
  });
}

async function assertCanWrite(user_id: string, transaction: Transaction): Promise<void> {
  const terms = getSupportTerms();
  if (!terms || !await hasAcceptedTerms(user_id, terms.version, transaction)) {
    throw new SupportBoardError(409, "SUPPORT_TERMS_REQUIRED", "게시판 이용 규칙에 동의해 주세요.");
  }
  if (await supportRow(`
    SELECT 1 FROM support_write_restrictions WHERE user_id = :user_id AND expires_at > statement_timestamp()
  `, { user_id }, transaction)) {
    throw new SupportBoardError(403, "SUPPORT_WRITE_RESTRICTED", "현재 게시판 글쓰기가 제한됐습니다.");
  }
}

function hashWrite(values: string[]): string {
  return createHash("sha256").update(JSON.stringify(values)).digest("hex");
}

function receiptScope(user_id: string, operation: WriteOperation, target_post_id: string | null, idempotency_key: string): SqlValues {
  return { user_id, operation, target_post_id, idempotency_key };
}

async function findReceipt(scope: SqlValues, transaction: Transaction): Promise<Receipt | undefined> {
  const match = `
    user_id = :user_id AND operation = :operation
    AND target_post_id IS NOT DISTINCT FROM CAST(:target_post_id AS uuid)
    AND idempotency_key = :idempotency_key
  `;
  await executeSupportSql(`DELETE FROM support_idempotency_receipts
    WHERE ${match} AND expires_at <= statement_timestamp()`, scope, transaction);
  return supportRow<Receipt>(`SELECT request_hash, result_post_id, result_reply_id
    FROM support_idempotency_receipts WHERE ${match}`, scope, transaction);
}

function checkReceipt(receipt: Receipt, request_hash: string): void {
  if (receipt.request_hash !== request_hash) {
    throw new SupportBoardError(409, "IDEMPOTENCY_CONFLICT", "같은 요청 키로 다른 내용을 보낼 수 없습니다.");
  }
}

async function saveReceipt(
  scope: SqlValues, request_hash: string, result_post_id: string, result_reply_id: string | null,
  transaction: Transaction,
): Promise<void> {
  await executeSupportSql(`
    INSERT INTO support_idempotency_receipts (
      user_id, operation, target_post_id, idempotency_key, request_hash, result_post_id, result_reply_id, expires_at
    ) VALUES (
      :user_id, :operation, :target_post_id, :idempotency_key, :request_hash,
      :result_post_id, :result_reply_id, statement_timestamp() + interval '24 hours'
    )
  `, { ...scope, request_hash, result_post_id, result_reply_id }, transaction);
}

export function createSupportPost(user_id: string, key: string, input: PostInput) {
  const scope = receiptScope(user_id, "CREATE_POST", null, key);
  const request_hash = hashWrite([input.category, input.title, input.body, input.audience]);
  const publication_status = input.audience === "PRIVATE" ? "PRIVATE" : "PENDING";
  return userTransaction(user_id, async (transaction) => {
    const existing = await findReceipt(scope, transaction);
    let post_id: string;
    if (existing) {
      await readSupportPost(user_id, existing.result_post_id, transaction, { lock: true });
      checkReceipt(existing, request_hash);
      post_id = existing.result_post_id;
    } else {
      await assertCanWrite(user_id, transaction);
      if (input.audience === "BOARD") validatePublicSupportContent(input.title, input.body);
      await chargeSupportRateLimit(user_id, "CREATE_POST", transaction);
      const post = (await supportRow<{ post_id: string }>(`
        INSERT INTO support_posts (author_user_id, category, title, body, requested_audience, publication_status)
        VALUES (:user_id, :category, :title, :body, :audience, :publication_status)
        RETURNING post_id
      `, { user_id, ...input, publication_status }, transaction))!;
      await saveReceipt(scope, request_hash, post.post_id, null, transaction);
      post_id = post.post_id;
    }
    return { post_id, publication_status, workflow_status: "RECEIVED" };
  });
}

function assertOwner(post: SupportPostRow, user_id: string): void {
  if (post.author_user_id !== user_id) throw supportPostNotFound();
}

export function addSupportReply(user_id: string, post_id: string, key: string, body: string) {
  const scope = receiptScope(user_id, "ADD_REPLY", post_id, key);
  const request_hash = hashWrite([body]);
  return userTransaction(user_id, async (transaction) => {
    const post = await readSupportPost(user_id, post_id, transaction, { lock: true });
    assertOwner(post, user_id);
    const existing = await findReceipt(scope, transaction);
    if (existing) {
      if (!await supportRow(`
        SELECT 1 FROM support_replies WHERE reply_id = :reply_id AND hidden_at IS NULL
      `, { reply_id: existing.result_reply_id }, transaction)) throw supportPostNotFound();
      checkReceipt(existing, request_hash);
      return { post_id, reply_id: existing.result_reply_id!, workflow_status: "IN_REVIEW" };
    }
    if (post.workflow_status === "CLOSED") {
      throw new SupportBoardError(409, "SUPPORT_POST_CLOSED", "종료된 문의에는 추가 설명을 보낼 수 없습니다.");
    }
    await assertCanWrite(user_id, transaction);
    await chargeSupportRateLimit(user_id, "ADD_REPLY", transaction);
    const reply = (await supportRow<{ reply_id: string }>(`
      INSERT INTO support_replies (post_id, author_kind, audience, body)
      VALUES (:post_id, 'AUTHOR', 'OWNER_ONLY', :body) RETURNING reply_id
    `, { post_id, body }, transaction))!;
    await executeSupportSql(`
      UPDATE support_posts SET workflow_status = 'IN_REVIEW', updated_at = statement_timestamp() WHERE post_id = :post_id
    `, { post_id }, transaction);
    await saveReceipt(scope, request_hash, post_id, reply.reply_id, transaction);
    return { post_id, reply_id: reply.reply_id, workflow_status: "IN_REVIEW" };
  });
}

export function withdrawSupportPost(user_id: string, post_id: string) {
  return userTransaction(user_id, async (transaction) => {
    const post = await supportRow<{ publication_status: string }>(`
      SELECT publication_status FROM support_posts WHERE post_id = :post_id AND author_user_id = :user_id FOR UPDATE
    `, { post_id, user_id }, transaction);
    if (!post) throw supportPostNotFound();
    if (post.publication_status !== "WITHDRAWN") {
      await executeSupportSql(`
        UPDATE support_posts SET publication_status = 'WITHDRAWN', workflow_status = 'CLOSED',
          withdrawn_at = statement_timestamp(), updated_at = statement_timestamp() WHERE post_id = :post_id
      `, { post_id }, transaction);
    }
    return { post_id, publication_status: "WITHDRAWN" };
  });
}

export async function listSupportPosts(
  user_id: string, scope: "mine" | "board", category: SupportCategory | undefined, page: PageInput,
) {
  const cursor_scope = `${scope}:${category ?? "*"}`;
  const cursor = decodeSupportCursor(page.cursor, cursor_scope);
  const mine = scope === "mine";
  const sort_column = mine ? "p.created_at" : "p.published_at";
  await chargeSupportRateLimit(user_id, "READ");
  const rows = await supportRows<SupportPostSummary & { cursor_at: string }>(`
    SELECT p.post_id, p.category, p.title, p.requested_audience, p.publication_status,
      p.workflow_status, p.created_at, p.updated_at, p.published_at,
      ${mine ? last_support_reply : "NULL"} AS last_developer_reply_at,
      ${supportCursorTimestamp(sort_column)} AS cursor_at
    FROM support_posts p
    WHERE p.publication_status <> 'WITHDRAWN' AND
      (${mine ? "p.author_user_id = :user_id" : support_public_condition})
      AND (:category IS NULL OR p.category = :category)
      AND (CAST(:at AS timestamptz) IS NULL OR
        (${sort_column}, p.post_id) < (CAST(:at AS timestamptz), CAST(:cursor_id AS uuid)))
    ORDER BY ${sort_column} DESC, p.post_id DESC LIMIT :limit
  `, { user_id, category: category ?? null, at: cursor?.at ?? null, cursor_id: cursor?.id ?? null, limit: page.limit + 1 });
  const result = makePage(rows, page.limit, (row) => encodeSupportCursor(cursor_scope, row.cursor_at, row.post_id));
  return { ...result, items: result.items.map((row) => postResponse(row, mine)) };
}

async function replyPage(post: SupportPostRow, mine: boolean, page: PageInput, transaction: Transaction) {
  const cursor_scope = `replies:${post.post_id}:${mine ? "mine" : "board"}`;
  const cursor = decodeSupportCursor(page.cursor, cursor_scope);
  const rows = await supportRows<ReplyRow & { cursor_at: string }>(`
    SELECT r.reply_id, r.author_kind, r.audience, r.body, r.created_at,
      ${supportCursorTimestamp("r.created_at")} AS cursor_at
    FROM support_replies r WHERE r.post_id = :post_id AND r.hidden_at IS NULL
      AND (:mine OR (r.audience = 'BOARD' AND r.author_kind = 'DEVELOPER'))
      AND (CAST(:at AS timestamptz) IS NULL OR
        (r.created_at, r.reply_id) > (CAST(:at AS timestamptz), CAST(:cursor_id AS uuid)))
    ORDER BY r.created_at, r.reply_id LIMIT :limit
  `, { post_id: post.post_id, mine, at: cursor?.at ?? null, cursor_id: cursor?.id ?? null, limit: page.limit + 1 }, transaction);
  const result = makePage(rows, page.limit, (row) => encodeSupportCursor(cursor_scope, row.cursor_at, row.reply_id));
  return { ...result, items: result.items.map((row) => replyResponse(row, mine)) };
}

function readTransaction<T>(work: (transaction: Transaction) => Promise<T>): Promise<T> {
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ }, work);
}

export async function getSupportPost(user_id: string, post_id: string, focus_reply_id?: string) {
  await chargeSupportRateLimit(user_id, "READ");
  return readTransaction(async (transaction) => {
    const post = await readSupportPost(user_id, post_id, transaction);
    const mine = post.author_user_id === user_id;
    if (focus_reply_id && !mine) throw supportPostNotFound();
    const focused_reply = focus_reply_id ? await supportRow<ReplyRow>(`
      SELECT reply_id, author_kind, audience, body, created_at
      FROM support_replies
      WHERE post_id = :post_id AND reply_id = :focus_reply_id
        AND author_kind = 'DEVELOPER' AND hidden_at IS NULL
    `, { post_id, focus_reply_id }, transaction) : undefined;
    const can_report = !mine && post.publication_status === "PUBLISHED";
    return {
      ...postResponse(post, mine),
      body: post.body,
      is_mine: mine,
      can_reply: mine && !post.write_restricted && post.workflow_status !== "CLOSED" && getSupportBoardMode() === "OPEN",
      can_report,
      can_report_author: can_report && post.author_active,
      can_block_author: can_report && post.author_active,
      replies: await replyPage(post, mine, { limit: 20 }, transaction),
      ...(focus_reply_id ? { focused_reply: focused_reply ? replyResponse(focused_reply, mine) : null } : {}),
    };
  });
}

export async function listSupportReplies(user_id: string, post_id: string, page: PageInput) {
  await chargeSupportRateLimit(user_id, "READ");
  return readTransaction(async (transaction) => {
    const post = await readSupportPost(user_id, post_id, transaction);
    return replyPage(post, post.author_user_id === user_id, page, transaction);
  });
}

export function reportSupportTarget(
  user_id: string, post_id: string, target: SupportReportTarget, reason: SupportReportReason, reply_id: string | null,
) {
  return sequelize.transaction(async (transaction) => {
    const author_id = target === "AUTHOR" ? await getSupportPostAuthor(post_id, transaction) : null;
    const accounts = await lockSupportAccounts(author_id ? [user_id, author_id] : [user_id], transaction);
    requireActiveSupportAccount(accounts, user_id);
    const post = await readSupportPost(user_id, post_id, transaction, { lock: true, public_only: true });
    if (post.author_user_id === user_id) {
      throw new SupportBoardError(403, "SUPPORT_REPORT_SELF", "본인의 문의는 신고할 수 없습니다.");
    }
    if (target === "AUTHOR" && (!post.author_active || post.author_user_id !== author_id)) {
      throw supportAuthorUnavailable();
    }
    if (target === "OFFICIAL_REPLY" && !await supportRow(`
      SELECT 1 FROM support_replies WHERE post_id = :post_id AND reply_id = :reply_id
        AND author_kind = 'DEVELOPER' AND audience = 'BOARD' AND hidden_at IS NULL
    `, { post_id, reply_id }, transaction)) throw supportPostNotFound();

    const target_columns = { POST: "post_id", AUTHOR: "reported_author_user_id", OFFICIAL_REPLY: "reply_id" } as const;
    const target_ids = { POST: post_id, AUTHOR: author_id, OFFICIAL_REPLY: reply_id };
    const existing = await supportRow<{ report_id: string }>(`
      SELECT report_id FROM support_reports
      WHERE reporter_user_id = :user_id AND target = :target AND ${target_columns[target]} = :target_id
    `, { user_id, target, target_id: target_ids[target] }, transaction);
    if (existing) return existing;

    await chargeSupportRateLimit(user_id, "REPORT", transaction);
    return (await supportRow<{ report_id: string }>(`
      INSERT INTO support_reports (reporter_user_id, post_id, target, reason, reply_id, reported_author_user_id)
      VALUES (:user_id, :post_id, :target, :reason, :reply_id, :author_id) RETURNING report_id
    `, { user_id, post_id, target, reason, reply_id, author_id }, transaction))!;
  });
}

interface BlockRow { block_id: string; created_at: Date }

export function blockSupportAuthor(user_id: string, post_id: string) {
  return sequelize.transaction(async (transaction) => {
    const author_id = await getSupportPostAuthor(post_id, transaction);
    const accounts = await lockSupportAccounts(author_id ? [user_id, author_id] : [user_id], transaction);
    requireActiveSupportAccount(accounts, user_id);
    const post = await supportRow<{ author_user_id: string | null }>(`
      SELECT author_user_id FROM support_posts WHERE post_id = :post_id AND publication_status = 'PUBLISHED' FOR UPDATE
    `, { post_id }, transaction);
    if (!post) throw supportPostNotFound();
    if (!author_id || post.author_user_id !== author_id ||
        !accounts.some((account) => account.user_id === author_id && account.account_status === "ACTIVE")) {
      throw supportAuthorUnavailable();
    }
    if (user_id === author_id) {
      throw new SupportBoardError(403, "SUPPORT_BLOCK_SELF", "본인을 차단할 수 없습니다.");
    }
    const existing = await supportRow<BlockRow>(`
      SELECT block_id, created_at FROM support_user_blocks WHERE blocker_user_id = :user_id AND blocked_user_id = :author_id
    `, { user_id, author_id }, transaction);
    if (existing) return existing;
    return (await supportRow<BlockRow>(`
      INSERT INTO support_user_blocks (blocker_user_id, blocked_user_id) VALUES (:user_id, :author_id)
      RETURNING block_id, created_at
    `, { user_id, author_id }, transaction))!;
  });
}

export async function listSupportBlocks(user_id: string, page: PageInput) {
  const cursor = decodeSupportCursor(page.cursor, "blocks");
  await chargeSupportRateLimit(user_id, "READ");
  const rows = await supportRows<BlockRow & { cursor_at: string }>(`
    SELECT b.block_id, b.created_at, ${supportCursorTimestamp("b.created_at")} AS cursor_at
    FROM support_user_blocks b WHERE b.blocker_user_id = :user_id
      AND (CAST(:at AS timestamptz) IS NULL OR
        (b.created_at, b.block_id) < (CAST(:at AS timestamptz), CAST(:cursor_id AS uuid)))
    ORDER BY b.created_at DESC, b.block_id DESC LIMIT :limit
  `, { user_id, at: cursor?.at ?? null, cursor_id: cursor?.id ?? null, limit: page.limit + 1 });
  const result = makePage(rows, page.limit, (row) => encodeSupportCursor("blocks", row.cursor_at, row.block_id));
  return { ...result, items: result.items.map(({ block_id, created_at }) => ({ block_id, created_at })) };
}

export function unblockSupportAuthor(user_id: string, block_id: string) {
  return userTransaction(user_id, async (transaction) => {
    await executeSupportSql(`
      DELETE FROM support_user_blocks WHERE blocker_user_id = :user_id AND block_id = :block_id
    `, { user_id, block_id }, transaction);
    return { block_id };
  });
}
