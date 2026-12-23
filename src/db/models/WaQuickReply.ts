import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaQuickReplyAttributes {
  id: string;
  account_id: string;
  user_id: number;
  title: string;
  kind: "text" | "interactive";
  content_text: string | null;
  interactive_payload: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

export type WaQuickReplyCreationAttributes = Optional<
  WaQuickReplyAttributes,
  | "kind"
  | "content_text"
  | "interactive_payload"
  | "created_at"
  | "updated_at"
>;

class WaQuickReply
  extends Model<WaQuickReplyAttributes, WaQuickReplyCreationAttributes>
  implements WaQuickReplyAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare title: string;
  declare kind: "text" | "interactive";
  declare content_text: string | null;
  declare interactive_payload: Record<string, unknown> | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaQuickReply.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    title: { type: DataTypes.TEXT, allowNull: false },
    kind: {
      type: DataTypes.ENUM("text", "interactive"),
      allowNull: false,
      defaultValue: "text",
    },
    content_text: { type: DataTypes.TEXT, allowNull: true },
    interactive_payload: { type: DataTypes.JSON, allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_quick_replies",
    underscored: true,
    timestamps: true,
  },
);

export default WaQuickReply;