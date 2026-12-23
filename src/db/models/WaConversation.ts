import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export type WaConversationStatus = "open" | "pending" | "closed";

export interface WaConversationAttributes {
  id: string;
  account_id: string;
  user_id: number;
  contact_id: string;
  status: WaConversationStatus;
  assigned_agent_id: number | null;
  last_message_text: string | null;
  last_message_at: Date | null;
  unread_count: number;
  ai_autoreply_disabled: boolean;
  ai_reply_count: number;
  ai_handoff_summary: string | null;
  first_inbound_at: Date | null;
  last_inbound_at: Date | null;
  last_reply_at: Date | null;
  closed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type WaConversationCreationAttributes = Optional<
  WaConversationAttributes,
  | "status"
  | "assigned_agent_id"
  | "last_message_text"
  | "last_message_at"
  | "unread_count"
  | "ai_autoreply_disabled"
  | "ai_reply_count"
  | "ai_handoff_summary"
  | "first_inbound_at"
  | "last_inbound_at"
  | "last_reply_at"
  | "closed_at"
  | "created_at"
  | "updated_at"
>;

class WaConversation
  extends Model<WaConversationAttributes, WaConversationCreationAttributes>
  implements WaConversationAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare contact_id: string;
  declare status: WaConversationStatus;
  declare assigned_agent_id: number | null;
  declare last_message_text: string | null;
  declare last_message_at: Date | null;
  declare unread_count: number;
  declare ai_autoreply_disabled: boolean;
  declare ai_reply_count: number;
  declare ai_handoff_summary: string | null;
  declare first_inbound_at: Date | null;
  declare last_inbound_at: Date | null;
  declare last_reply_at: Date | null;
  declare closed_at: Date | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaConversation.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    contact_id: { type: DataTypes.CHAR(36), allowNull: false },
    status: {
      type: DataTypes.ENUM("open", "pending", "closed"),
      allowNull: false,
      defaultValue: "open",
    },
    assigned_agent_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    last_message_text: { type: DataTypes.TEXT, allowNull: true },
    last_message_at: { type: DataTypes.DATE(3), allowNull: true },
    unread_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    ai_autoreply_disabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    ai_reply_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    ai_handoff_summary: { type: DataTypes.TEXT, allowNull: true },
    first_inbound_at: { type: DataTypes.DATE(3), allowNull: true },
    last_inbound_at: { type: DataTypes.DATE(3), allowNull: true },
    last_reply_at: { type: DataTypes.DATE(3), allowNull: true },
    closed_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_conversations",
    underscored: true,
    timestamps: true,
  },
);

export default WaConversation;