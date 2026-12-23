import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAccountInvitationAttributes {
  id: string;
  account_id: string;
  token_hash: string;
  role: "admin" | "agent" | "viewer";
  created_by_user_id: number | null;
  label: string | null;
  created_at: Date;
  expires_at: Date;
  accepted_at: Date | null;
  accepted_by_user_id: number | null;
}

export type WaAccountInvitationCreationAttributes = Optional<
  WaAccountInvitationAttributes,
  "created_by_user_id" | "label" | "accepted_at" | "accepted_by_user_id" | "created_at"
>;

class WaAccountInvitation
  extends Model<WaAccountInvitationAttributes, WaAccountInvitationCreationAttributes>
  implements WaAccountInvitationAttributes
{
  declare id: string;
  declare account_id: string;
  declare token_hash: string;
  declare role: "admin" | "agent" | "viewer";
  declare created_by_user_id: number | null;
  declare label: string | null;
  declare readonly created_at: Date;
  declare expires_at: Date;
  declare accepted_at: Date | null;
  declare accepted_by_user_id: number | null;
}

WaAccountInvitation.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    token_hash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
    role: {
      type: DataTypes.ENUM("admin", "agent", "viewer"),
      allowNull: false,
    },
    created_by_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    label: { type: DataTypes.TEXT, allowNull: true },
    created_at: DataTypes.DATE(3),
    expires_at: { type: DataTypes.DATE(3), allowNull: false },
    accepted_at: { type: DataTypes.DATE(3), allowNull: true },
    accepted_by_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  },
  {
    sequelize,
    tableName: "wa_account_invitations",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaAccountInvitation;