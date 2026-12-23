import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaMessageAttributes {
  id: string;
  conversation_id: string;
  sender_type: "customer" | "agent" | "bot";
  sender_id: number | null;
  content_type: string;
  content_text: string | null;
  media_url: string | null;
  media_type: string | null;
  template_name: string | null;
  message_id: string | null;
  status: string;
  error_code: number | null;
  error_title: string | null;
  error_details: string | null;
  failure_reason: string | null;
  interactive_reply_id: string | null;
  interactive_payload: Record<string, unknown> | null;
  unsupported_reason: string | null;
  reply_to_message_id: string | null;
  ai_generated: boolean;
  created_at: Date;
}

export type WaMessageCreationAttributes = Optional<
  WaMessageAttributes,
  | "sender_id"
  | "content_type"
  | "content_text"
  | "media_url"
  | "media_type"
  | "template_name"
  | "message_id"
  | "status"
  | "error_code"
  | "error_title"
  | "error_details"
  | "failure_reason"
  | "interactive_reply_id"
  | "interactive_payload"
  | "unsupported_reason"
  | "reply_to_message_id"
  | "ai_generated"
  | "created_at"
>;

class WaMessage
  extends Model<WaMessageAttributes, WaMessageCreationAttributes>
  implements WaMessageAttributes
{
  declare id: string;
  declare conversation_id: string;
  declare sender_type: "customer" | "agent" | "bot";
  declare sender_id: number | null;
  declare content_type: string;
  declare content_text: string | null;
  declare media_url: string | null;
  declare media_type: string | null;
  declare template_name: string | null;
  declare message_id: string | null;
  declare status: string;
  declare error_code: number | null;
  declare error_title: string | null;
  declare error_details: string | null;
  declare failure_reason: string | null;
  declare interactive_reply_id: string | null;
  declare interactive_payload: Record<string, unknown> | null;
  declare unsupported_reason: string | null;
  declare reply_to_message_id: string | null;
  declare ai_generated: boolean;
  declare readonly created_at: Date;
}

WaMessage.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    conversation_id: { type: DataTypes.CHAR(36), allowNull: false },
    sender_type: {
      type: DataTypes.ENUM("customer", "agent", "bot"),
      allowNull: false,
    },
    sender_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    content_type: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "text",
    },
    content_text: { type: DataTypes.TEXT, allowNull: true },
    media_url: { type: DataTypes.TEXT, allowNull: true },
    media_type: { type: DataTypes.TEXT, allowNull: true },
    template_name: { type: DataTypes.TEXT, allowNull: true },
    message_id: { type: DataTypes.STRING(255), allowNull: true },
    status: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "sent",
    },
    error_code: { type: DataTypes.INTEGER, allowNull: true },
    error_title: { type: DataTypes.TEXT, allowNull: true },
    error_details: { type: DataTypes.TEXT, allowNull: true },
    failure_reason: { type: DataTypes.TEXT, allowNull: true },
    interactive_reply_id: { type: DataTypes.TEXT, allowNull: true },
    interactive_payload: { type: DataTypes.JSON, allowNull: true },
    unsupported_reason: { type: DataTypes.TEXT, allowNull: true },
    reply_to_message_id: { type: DataTypes.CHAR(36), allowNull: true },
    ai_generated: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_messages",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaMessage;