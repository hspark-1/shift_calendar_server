import { Op, Transaction } from "sequelize";
import { sequelize } from "../config/database";
import { User, UserPushPreference } from "../models";

interface PushPreferenceSnapshot {
  push_enabled: boolean;
  disable_revision: number;
  updated_at: Date | null;
}

export const default_push_preference: Readonly<PushPreferenceSnapshot> = {
  push_enabled: true,
  disable_revision: 0,
  updated_at: null,
};

export class PushPreferenceAccountError extends Error {
  constructor(public readonly code: "UNAUTHORIZED" | "ACCOUNT_DELETION_IN_PROGRESS") {
    super(code);
  }
}

export async function getPushPreference(
  user_id: string,
  transaction?: Transaction,
): Promise<PushPreferenceSnapshot> {
  return (await UserPushPreference.findByPk(user_id, { transaction })) ?? default_push_preference;
}

export async function getPushPreferences(
  user_ids: string[],
  transaction: Transaction,
): Promise<Map<string, PushPreferenceSnapshot>> {
  const rows = await UserPushPreference.findAll({
    where: { user_id: { [Op.in]: user_ids } },
    transaction,
  });
  const preferences = new Map<string, PushPreferenceSnapshot>(
    user_ids.map((user_id) => [user_id, default_push_preference]),
  );
  for (const row of rows) preferences.set(row.user_id, row);
  return preferences;
}

export async function setPushPreference(
  user_id: string,
  push_enabled: boolean,
): Promise<PushPreferenceSnapshot> {
  return sequelize.transaction(async (transaction) => {
    // Serialize PUTs, including first insertion, with account deletion.
    // NO KEY UPDATE remains compatible with notification FK key-share locks.
    const user = await User.findByPk(user_id, {
      transaction,
      lock: transaction.LOCK.NO_KEY_UPDATE,
    });
    if (!user) throw new PushPreferenceAccountError("UNAUTHORIZED");
    if (user.account_status !== "ACTIVE") {
      throw new PushPreferenceAccountError("ACCOUNT_DELETION_IN_PROGRESS");
    }

    const preference = await UserPushPreference.findByPk(user_id, { transaction });
    if (!preference) {
      return UserPushPreference.create({
        user_id,
        push_enabled,
        disable_revision: push_enabled ? 0 : 1,
      }, { transaction });
    }
    if (preference.push_enabled === push_enabled) return preference;
    return preference.update({
      push_enabled,
      disable_revision: preference.disable_revision + (push_enabled ? 0 : 1),
      updated_at: new Date(),
    }, { transaction });
  });
}
