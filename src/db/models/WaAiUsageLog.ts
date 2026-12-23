import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAiUsageLogAttributes {
  id: string;
  account_id: string;
  conversation_id: string | null;
  mode: "auto_reply" | "draft";
  provider: "openai" | "anthropic" | "openai_compatible";
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  created_at: Date;
}

export type WaAiUsageLogCreationAttributes = Optional<
  WaAiUsageLogAttributes,
  | "conversation_id"
  | "prompt_tokens"
  | "completion_tokens"
  | "total_tokens"
  | "created_at"
>;

class WaAiUsageLog
  extends Model<WaAiUsageLogAttributes, WaAiUsageLogCreationAttributes>
  implements WaAiUsageLogAttributes
{
  declare id: string;
  declare account_id: string;
  declare conversation_id: string | null;
  declare mode: "auto_reply" | "draft";
  declare provider: "openai" | "anthropic" | "openai_compatible";
  declare model: string;
  declare prompt_tokens: number;
  declare completion_tokens: number;
  declare total_tokens: number;
  declare readonly created_at: Date;
}

WaAiUsageLog.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    conversation_id: { type: DataTypes.CHAR(36), allowNull: true },
    mode: {
      type: DataTypes.ENUM("auto_reply", "draft"),
      allowNull: false,
    },
    provider: {
      type: DataTypes.ENUM("openai", "anthropic", "openai_compatible"),
      allowNull: false,
    },
    model: { type: DataTypes.STRING(128), allowNull: false },
    prompt_tokens: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    completion_tokens: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    total_tokens: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_ai_usage_log",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaAiUsageLog;