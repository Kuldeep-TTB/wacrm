import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaNotificationAttributes {
  id: string;
  account_id: string;
  user_id: number;
  type: string;
  conversation_id: string | null;
  contact_id: string | null;
  actor_user_id: number | null;
  title: string;
  body: string | null;
  read_at: Date | null;
  created_at: Date;
}

export type WaNotificationCreationAttributes = Optional<
  WaNotificationAttributes,
  | "type"
  | "conversation_id"
  | "contact_id"
  | "actor_user_id"
  | "body"
  | "read_at"
  | "created_at"
>;

class WaNotification
  extends Model<WaNotificationAttributes, WaNotificationCreationAttributes>
  implements WaNotificationAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare type: string;
  declare conversation_id: string | null;
  declare contact_id: string | null;
  declare actor_user_id: number | null;
  declare title: string;
  declare body: string | null;
  declare read_at: Date | null;
  declare readonly created_at: Date;
}

WaNotification.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    type: {
      type: DataTypes.STRING(64),
      allowNull: false,
      defaultValue: "conversation_assigned",
    },
    conversation_id: { type: DataTypes.CHAR(36), allowNull: true },
    contact_id: { type: DataTypes.CHAR(36), allowNull: true },
    actor_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    title: { type: DataTypes.TEXT, allowNull: false },
    body: { type: DataTypes.TEXT, allowNull: true },
    read_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_notifications",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaNotification;