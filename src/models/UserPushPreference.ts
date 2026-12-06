import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/database";

interface UserPushPreferenceAttributes {
  user_id: string;
  push_enabled: boolean;
  disable_revision: number;
  updated_at: Date;
}

class UserPushPreference extends Model<
  UserPushPreferenceAttributes,
  Optional<UserPushPreferenceAttributes, "push_enabled" | "disable_revision" | "updated_at">
> implements UserPushPreferenceAttributes {
  declare user_id: string;
  declare push_enabled: boolean;
  declare disable_revision: number;
  declare updated_at: Date;
}

UserPushPreference.init(
  {
    user_id: {
      type: DataTypes.UUID,
      primaryKey: true,
      references: { model: "users", key: "user_id" },
      onDelete: "CASCADE",
    },
    push_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    disable_revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    sequelize,
    tableName: "user_push_preferences",
    modelName: "UserPushPreference",
    timestamps: false,
  },
);

export default UserPushPreference;
