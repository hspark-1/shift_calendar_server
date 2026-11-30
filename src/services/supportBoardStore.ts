import { QueryTypes, Transaction } from "sequelize";
import { sequelize } from "../config/database";
import { getSupportBoardLimit, SupportBoardOperation } from "../config/supportBoard";
import { SupportBoardError, supportPostNotFound } from "./supportBoardPolicy";

export type SqlValues = Record<string, string | number | boolean | null | string[]>;

export function supportRows<Row extends object>(
  sql: string,
  replacements: SqlValues = {},
  transaction?: Transaction,
): Promise<Row[]> {
  return sequelize.query<Row>(sql, { replacements, transaction, type: QueryTypes.SELECT });
}

export async function supportRow<Row extends object>(
  sql: string,
  replacements: SqlValues = {},
  transaction?: Transaction,
): Promise<Row | undefined> {
  return (await supportRows<Row>(sql, replacements, transaction))[0];
}

export async function executeSupportSql(
  sql: string,
  replacements: SqlValues,
  transaction: Transaction,
): Promise<void> {
  await sequelize.query(sql, { replacements, transaction });
}

interface SupportAccount {
  user_id: string;
  account_status: "ACTIVE" | "DELETION_PENDING";
  profile_completed_at: Date | null;
}

export async function lockSupportAccounts(
  user_ids: string[],
  transaction: Transaction,
): Promise<SupportAccount[]> {
  return supportRows<SupportAccount>(`
    SELECT user_id, account_status, profile_completed_at
    FROM users WHERE user_id IN (:user_ids) ORDER BY user_id FOR UPDATE
  `, { user_ids }, transaction);
}

export function requireActiveSupportAccount(accounts: SupportAccount[], user_id: string): void {
  const user = accounts.find((account) => account.user_id === user_id);
  if (!user) throw new SupportBoardError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
  if (user.account_status !== "ACTIVE") {
    throw new SupportBoardError(409, "ACCOUNT_DELETION_IN_PROGRESS", "회원 탈퇴가 처리 중입니다.");
  }
  if (!user.profile_completed_at) {
    throw new SupportBoardError(400, "PROFILE_SETUP_REQUIRED", "가입 프로필을 먼저 완료해주세요.");
  }
}

export async function chargeSupportRateLimit(
  user_id: string,
  operation: SupportBoardOperation,
  transaction?: Transaction,
): Promise<void> {
  const result = (await supportRow<{ allowed: boolean; retry_after: number }>(`
    WITH current_window AS (
      SELECT date_trunc('hour', statement_timestamp(), 'UTC') AS window_start
    ), incremented AS (
      INSERT INTO support_write_rate_limits (user_id, operation, window_start, expires_at, used_count)
      SELECT :user_id, :operation, window_start, window_start + interval '1 hour', 1 FROM current_window
      ON CONFLICT (user_id, operation, window_start) DO UPDATE
        SET used_count = support_write_rate_limits.used_count + 1
        WHERE support_write_rate_limits.used_count < :limit
      RETURNING used_count
    )
    SELECT EXISTS (SELECT 1 FROM incremented) AS allowed,
      greatest(1, ceil(extract(epoch FROM
        (window_start + interval '1 hour' - statement_timestamp())))::int) AS retry_after
    FROM current_window
  `, { user_id, operation, limit: getSupportBoardLimit(operation) }, transaction))!;
  if (!result.allowed) {
    throw new SupportBoardError(429, "SUPPORT_RATE_LIMITED", "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", result.retry_after);
  }
}

export interface SupportPostRow {
  post_id: string;
  author_user_id: string | null;
  author_active: boolean;
  write_restricted: boolean;
  category: string;
  title: string;
  body: string;
  requested_audience: string;
  publication_status: string;
  workflow_status: string;
  created_at: Date;
  updated_at: Date;
  published_at: Date | null;
  last_developer_reply_at: Date | null;
}

const support_post_columns = `
  p.*, coalesce(author.account_status = 'ACTIVE', false) AS author_active
`;
const support_post_with_author = `
  support_posts p LEFT JOIN users author ON author.user_id = p.author_user_id
`;
export const support_public_condition = `
  p.publication_status = 'PUBLISHED' AND NOT EXISTS (
    SELECT 1 FROM support_user_blocks b
    WHERE b.blocker_user_id = :user_id AND b.blocked_user_id = p.author_user_id
  )
`;
export const last_support_reply = `
  (SELECT max(r.created_at) FROM support_replies r
   WHERE r.post_id = p.post_id AND r.author_kind = 'DEVELOPER' AND r.hidden_at IS NULL)
`;

export async function readSupportPost(
  user_id: string,
  post_id: string,
  transaction?: Transaction,
  options?: { lock?: boolean; public_only?: boolean },
): Promise<SupportPostRow> {
  const access_condition = options?.public_only
    ? support_public_condition
    : `(p.author_user_id = :user_id OR (${support_public_condition}))`;
  const post = await supportRow<SupportPostRow>(`
    SELECT ${support_post_columns},
      CASE WHEN p.author_user_id = :user_id AND NOT :public_only
        THEN ${last_support_reply} END AS last_developer_reply_at,
      CASE WHEN p.author_user_id = :user_id AND NOT :public_only THEN EXISTS (
        SELECT 1 FROM support_write_restrictions w
        WHERE w.user_id = :user_id AND w.expires_at > statement_timestamp()
      ) ELSE false END AS write_restricted
    FROM ${support_post_with_author}
    WHERE p.post_id = :post_id AND p.publication_status <> 'WITHDRAWN'
      AND (${access_condition})
    ${options?.lock ? "FOR UPDATE OF p" : ""}
  `, { user_id, post_id, public_only: options?.public_only ?? false }, transaction);
  if (!post) throw supportPostNotFound();
  return post;
}

export async function getSupportPostAuthor(post_id: string, transaction: Transaction): Promise<string | null> {
  const row = await supportRow<{ author_user_id: string | null }>(`
    SELECT author_user_id FROM support_posts WHERE post_id = :post_id
  `, { post_id }, transaction);
  if (!row) throw supportPostNotFound();
  return row.author_user_id;
}

// PostgreSQL timestamps have finer precision than JavaScript Date.
export function supportCursorTimestamp(column: "p.created_at" | "p.published_at" | "r.created_at" | "b.created_at"): string {
  return `to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
}

export async function assertSupportBoardSchema(): Promise<void> {
  const result = await supportRow<{ present: boolean }>(`
    SELECT bool_and(to_regclass(name) IS NOT NULL) AS present FROM unnest(ARRAY[
      'support_posts', 'support_replies', 'support_reports', 'support_user_blocks',
      'support_terms_acceptances', 'support_idempotency_receipts', 'support_write_rate_limits',
      'support_write_restrictions', 'support_board_operators', 'support_moderation_actions'
    ]) AS tables(name)
  `);
  if (!result?.present) throw new Error("SUPPORT_BOARD_SCHEMA_REQUIRED");
}
