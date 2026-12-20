import { randomBytes } from "node:crypto";
import { QueryTypes, Transaction } from "sequelize";
import { sequelize } from "../config/database";
import { getInvitationPolicy, getInvitationPublicOrigin, type InvitationType } from "../config/invitations";
import { Friendship, Group, GroupMember } from "../models";
import { findPendingFriendRequest } from "./friendService";
import {
  addGroupMember,
  assertGroupCapacity,
  hasGroupPermission,
  lockActiveGroup,
  lockGroupForActor,
} from "./groupService";
import {
  chargeInvitationRate,
  findInvitation,
  getInvitationRedemption,
  hashInvitationToken,
  InvitationError,
  recordInvitationRedemption,
  requireActiveInvitationUsers,
  requireInvitationCapacity,
  requireInvitationEnabled,
  validateInvitationState,
} from "./invitationStore";

export async function issueInvitation(
  inviter_user_id: string,
  invite_type: InvitationType,
  group_id: string | null,
) {
  await chargeInvitationRate(inviter_user_id, "issue");
  const policy = getInvitationPolicy(invite_type);
  const invite_token = randomBytes(32).toString("base64url");
  const invite_url = `${getInvitationPublicOrigin()}/invite/${invite_token}`;
  return sequelize.transaction(async (transaction) => {
    const [inviter] = await requireActiveInvitationUsers([inviter_user_id], transaction);
    let group_name: string | null = null;
    if (group_id) {
      const { group, actor_member } = await lockGroupForActor(group_id, inviter_user_id, transaction);
      if (!hasGroupPermission(actor_member.role, "INVITE")) {
        throw new InvitationError("INVITATION_PERMISSION_DENIED");
      }
      group_name = group.name;
    }
    const [link] = await sequelize.query<{ invitation_id: string; expires_at: Date }>(
      `INSERT INTO invitations (invite_type, inviter_user_id, group_id, token_hash, max_uses, expires_at)
       VALUES (:invite_type, :inviter_user_id, :group_id, :token_hash, :max_uses,
               now() + make_interval(secs => :ttl_seconds))
       RETURNING invitation_id, expires_at`,
      {
        replacements: {
          invite_type, inviter_user_id, group_id, token_hash: hashInvitationToken(invite_token),
          max_uses: policy.max_uses, ttl_seconds: policy.ttl_days * 86400,
        },
        type: QueryTypes.SELECT,
        transaction,
      },
    );
    return { ...link, invite_type, invite_token, invite_url, inviter_name: inviter.name, group_name };
  });
}

async function requireGroupInviter(group_id: string, inviter_user_id: string, transaction?: Transaction) {
  const member = await GroupMember.findOne({
    attributes: ["role"],
    where: { group_id, user_id: inviter_user_id, removed_at: null },
    transaction,
  });
  if (!member || !hasGroupPermission(member.role, "INVITE")) {
    throw new InvitationError("INVITATION_PERMISSION_DENIED");
  }
}

export async function getPublicInvitationMetadata(
  token: string,
): Promise<{ invitation_id: string; invite_type: InvitationType } | null> {
  try {
    const invitation = await findInvitation(token);
    validateInvitationState(invitation);
    await requireActiveInvitationUsers([invitation.inviter_user_id]);
    if (invitation.group_id) await requireGroupInviter(invitation.group_id, invitation.inviter_user_id);
    return { invitation_id: invitation.invitation_id, invite_type: invitation.invite_type };
  } catch (error) {
    if (error instanceof InvitationError) return null;
    throw error;
  }
}

async function getGroupInvitationProgress(group_id: string, user_id: string, transaction?: Transaction) {
  const member = await GroupMember.findOne({
    attributes: ["group_member_id"],
    where: { group_id, user_id, removed_at: null },
    transaction,
  });
  if (member) return { status: "ALREADY_MEMBER" as const };

  const [direct_invitation] = await sequelize.query<{ direct_invitation_id: string }>(
    `SELECT gi.invitation_id AS direct_invitation_id
       FROM group_invitations gi
       JOIN users inviter ON inviter.user_id = gi.inviter_user_id AND inviter.account_status = 'ACTIVE'
       JOIN friendships f
         ON f.user_id_a = LEAST(gi.inviter_user_id, gi.invitee_user_id)
        AND f.user_id_b = GREATEST(gi.inviter_user_id, gi.invitee_user_id)
      WHERE gi.group_id = :group_id AND gi.invitee_user_id = :user_id
        AND gi.status = 'PENDING' AND gi.expires_at > statement_timestamp()`,
    { replacements: { group_id, user_id }, type: QueryTypes.SELECT, transaction },
  );
  if (direct_invitation) return { status: "DIRECT_INVITATION_PENDING" as const, ...direct_invitation };
  return { status: "CAN_JOIN" as const };
}

export async function resolveInvitation(user_id: string, token: string) {
  await chargeInvitationRate(user_id, "resolve");
  const invitation = await findInvitation(token);
  validateInvitationState(invitation);
  const { invitation_id, invite_type, inviter_user_id, group_id, expires_at } = invitation;
  const [inviter] = await requireActiveInvitationUsers([inviter_user_id], undefined, {
    include_phone_last4: invite_type === "FRIEND_INVITE",
  });
  if (group_id) {
    const group = await Group.findOne({
      attributes: ["name"],
      where: { group_id, deleted_at: null },
    });
    if (!group) throw new InvitationError("INVITATION_NOT_FOUND");
    await requireGroupInviter(group_id, inviter_user_id);
    const progress = await getGroupInvitationProgress(group_id, user_id);
    if (progress.status === "CAN_JOIN") {
      if (await getInvitationRedemption(invitation_id, user_id)) {
        throw new InvitationError("INVITATION_ALREADY_REDEEMED");
      }
      requireInvitationCapacity(invitation);
    }
    const member_count = await GroupMember.count({ where: { group_id, removed_at: null } });
    return { invitation_id, invite_type, expires_at, group_id, group_name: group.name, inviter_name: inviter.name, member_count, ...progress };
  }

  const phone_last4: unknown = inviter.get("phone_last4");
  const friend = {
    addressee_user_id: inviter_user_id,
    name: inviter.name,
    profile_image_url: inviter.profile_image_url ?? null,
    ...(typeof phone_last4 === "string" && /^[0-9]{4}$/.test(phone_last4) && { phone_last4 }),
  };
  const result = { invitation_id, invite_type, expires_at, friend };
  if (user_id === inviter_user_id) return { ...result, status: "SELF" };
  const pair = Friendship.sortUserIds(user_id, inviter_user_id);
  if (await Friendship.findOne({ where: pair, attributes: ["user_id_a"] })) {
    return { ...result, status: "ALREADY_FRIENDS" };
  }
  const pending = await findPendingFriendRequest(user_id, inviter_user_id);
  if (pending) {
    return {
      ...result,
      status: pending.requester_user_id === user_id ? "OUTGOING_PENDING" : "INCOMING_PENDING",
      request_id: pending.request_id,
    };
  }
  if (await getInvitationRedemption(invitation_id, user_id)) {
    throw new InvitationError("INVITATION_ALREADY_REDEEMED");
  }
  requireInvitationCapacity(invitation);
  return { ...result, status: "CAN_REQUEST" };
}

export async function acceptGroupInvitationLink(user_id: string, token: string) {
  await chargeInvitationRate(user_id, "accept");
  const initial = await findInvitation(token);
  validateInvitationState(initial);
  const { group_id, inviter_user_id, invitation_id } = initial;
  if (!group_id) throw new InvitationError("INVITATION_TARGET_MISMATCH");
  return sequelize.transaction(async (transaction) => {
    // Account purge locks users before locking any affected group.
    await requireActiveInvitationUsers([user_id, inviter_user_id], transaction);
    const group = await lockActiveGroup(group_id, transaction);
    const invitation = await findInvitation(token, transaction);
    validateInvitationState(invitation);
    await requireGroupInviter(group_id, inviter_user_id, transaction);
    const progress = await getGroupInvitationProgress(group_id, user_id, transaction);
    if (progress.status !== "CAN_JOIN") return { invitation_id, group_id, ...progress };
    if (await getInvitationRedemption(invitation_id, user_id, transaction)) {
      throw new InvitationError("INVITATION_ALREADY_REDEEMED");
    }
    await assertGroupCapacity(group_id, transaction);
    requireInvitationCapacity(invitation);
    validateInvitationState(invitation);
    await addGroupMember(group, user_id, inviter_user_id, new Date(), transaction);
    await recordInvitationRedemption(invitation, user_id, transaction);
    return { invitation_id, group_id, status: "JOINED" as const };
  });
}

export async function revokeInvitation(user_id: string, invitation_id: string) {
  requireInvitationEnabled();
  const [invitation] = await sequelize.query<{ invitation_id: string; revoked_at: Date }>(
    `UPDATE invitations SET revoked_at = COALESCE(revoked_at, now())
      WHERE invitation_id = :invitation_id AND inviter_user_id = :user_id
      RETURNING invitation_id, revoked_at`,
    { replacements: { invitation_id, user_id }, type: QueryTypes.SELECT },
  );
  if (!invitation) throw new InvitationError("INVITATION_NOT_FOUND");
  return invitation;
}
