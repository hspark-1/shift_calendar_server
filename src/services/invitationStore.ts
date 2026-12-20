import { createHash } from "node:crypto";
import { col, fn, QueryTypes, Transaction } from "sequelize";
import { sequelize } from "../config/database";
import {
  getInvitationRateLimit,
  invitation_token_pattern,
  isInvitationEnabled,
  type InvitationOperation,
  type InvitationType,
} from "../config/invitations";
import { User } from "../models";

const errors = {
  INVITATIONS_DISABLED: [404, "초대 링크 기능을 사용할 수 없습니다."],
  INVITATION_NOT_FOUND: [404, "초대 링크를 찾을 수 없습니다."],
  INVITATION_EXPIRED: [410, "초대 링크가 만료되었습니다."],
  INVITATION_REVOKED: [410, "폐기된 초대 링크입니다."],
  INVITATION_PERMISSION_DENIED: [403, "유효한 초대 권한이 없습니다."],
  INVITATION_TARGET_MISMATCH: [403, "초대 링크의 대상이 일치하지 않습니다."],
  INVITATION_MAX_USES_EXCEEDED: [409, "초대 링크의 사용 횟수를 초과했습니다."],
  INVITATION_ALREADY_REDEEMED: [409, "이미 사용한 초대 링크입니다."],
  INVITATION_RATE_LIMIT_EXCEEDED: [429, "초대 요청이 너무 많습니다. 잠시 후 다시 시도해주세요."],
} as const;

export class InvitationError extends Error {
  readonly status: number;

  constructor(readonly code: keyof typeof errors) {
    super(errors[code][1]);
    this.status = errors[code][0];
  }
}

export interface Invitation {
  invitation_id: string;
  invite_type: InvitationType;
  inviter_user_id: string;
  group_id: string | null;
  max_uses: number;
  used_count: number;
  expires_at: Date;
  revoked_at: Date | null;
}

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function requireInvitationEnabled(): void {
  if (!isInvitationEnabled()) throw new InvitationError("INVITATIONS_DISABLED");
}

export async function chargeInvitationRate(user_id: string, operation: InvitationOperation): Promise<void> {
  requireInvitationEnabled();
  const rows = await sequelize.query<{ hits: number }>(
    `INSERT INTO invitation_rate_limits (user_id, operation, window_start, hits)
     VALUES (:user_id, :operation, date_trunc('minute', statement_timestamp()), 1)
     ON CONFLICT (user_id, operation) DO UPDATE
       SET window_start = GREATEST(invitation_rate_limits.window_start, EXCLUDED.window_start),
           hits = CASE WHEN invitation_rate_limits.window_start < EXCLUDED.window_start
                       THEN 1 ELSE invitation_rate_limits.hits + 1 END
       WHERE invitation_rate_limits.window_start < EXCLUDED.window_start
          OR invitation_rate_limits.hits < :request_limit
     RETURNING hits`,
    {
      replacements: { user_id, operation, request_limit: getInvitationRateLimit(operation) },
      type: QueryTypes.SELECT,
    },
  );
  if (rows.length === 0) throw new InvitationError("INVITATION_RATE_LIMIT_EXCEEDED");
}

export async function findInvitation(token: string, transaction?: Transaction): Promise<Invitation> {
  requireInvitationEnabled();
  if (!invitation_token_pattern.test(token)) throw new InvitationError("INVITATION_NOT_FOUND");
  const [invitation] = await sequelize.query<Invitation>(
    `SELECT invitation_id, invite_type, inviter_user_id, group_id,
            max_uses, used_count, expires_at, revoked_at
       FROM invitations WHERE token_hash = :token_hash ${transaction ? "FOR UPDATE" : ""}`,
    { replacements: { token_hash: hashInvitationToken(token) }, type: QueryTypes.SELECT, transaction },
  );
  if (!invitation) throw new InvitationError("INVITATION_NOT_FOUND");
  return invitation;
}

export function validateInvitationState(invitation: Invitation): void {
  if (invitation.revoked_at) throw new InvitationError("INVITATION_REVOKED");
  if (invitation.expires_at.getTime() <= Date.now()) throw new InvitationError("INVITATION_EXPIRED");
}

export function requireInvitationCapacity(invitation: Invitation): void {
  if (invitation.used_count >= invitation.max_uses) {
    throw new InvitationError("INVITATION_MAX_USES_EXCEEDED");
  }
}

export async function requireActiveInvitationUsers(
  user_ids: string[],
  transaction?: Transaction,
  options: { include_phone_last4?: boolean } = {},
): Promise<User[]> {
  const unique_ids = [...new Set(user_ids)];
  const profile_attributes = ["user_id", "name", "profile_image_url"];
  const users = await User.findAll({
    attributes: options.include_phone_last4
      ? [...profile_attributes, [fn("right", col("phone"), 4), "phone_last4"]]
      : profile_attributes,
    where: { user_id: unique_ids, account_status: "ACTIVE" },
    order: [["user_id", "ASC"]],
    transaction,
    lock: transaction?.LOCK.SHARE,
  });
  if (users.length !== unique_ids.length) throw new InvitationError("INVITATION_NOT_FOUND");
  return users;
}

export async function getInvitationRedemption(
  invitation_id: string,
  user_id: string,
  transaction?: Transaction,
): Promise<{ friend_request_id: string | null } | undefined> {
  const [redemption] = await sequelize.query<{ friend_request_id: string | null }>(
    `SELECT friend_request_id FROM invitation_redemptions
      WHERE invitation_id = :invitation_id AND redeemed_by_user_id = :user_id`,
    { replacements: { invitation_id, user_id }, type: QueryTypes.SELECT, transaction },
  );
  return redemption;
}

export async function recordInvitationRedemption(
  invitation: Invitation,
  user_id: string,
  transaction: Transaction,
  friend_request_id: string | null = null,
): Promise<void> {
  const { invitation_id } = invitation;
  await sequelize.query(
    `INSERT INTO invitation_redemptions (invitation_id, redeemed_by_user_id, friend_request_id)
     VALUES (:invitation_id, :user_id, :friend_request_id)`,
    { replacements: { invitation_id, user_id, friend_request_id }, transaction },
  );
  await sequelize.query(
    "UPDATE invitations SET used_count = used_count + 1 WHERE invitation_id = :invitation_id",
    { replacements: { invitation_id }, transaction },
  );
}
