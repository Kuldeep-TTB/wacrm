import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAiConfigAttributes {
  id: string;
  account_id: string;
  created_by: number | null;
  provider: "openai" | "anthropic" | "openai_compatible";
  model: string;
  base_url: string | null;
  api_key: string;
  embeddings_api_key: string | null;
  system_prompt: string | null;
  is_active: boolean;
  auto_reply_enabled: boolean;
  auto_reply_max_per_conversation: number;
  handoff_agent_id: number | null;
  created_at: Date;
  updated_at: Date;
}

export type WaAiConfigCreationAttributes = Optional<
  WaAiConfigAttributes,
  | "created_by"
  | "base_url"
  | "embeddings_api_key"
  | "system_prompt"
  | "is_active"
  | "auto_reply_enabled"
  | "auto_reply_max_per_conversation"
  | "handoff_agent_id"
  | "created_at"
  | "updated_at"
>;

class WaAiConfig
  extends Model<WaAiConfigAttributes, WaAiConfigCreationAttributes>
  implements WaAiConfigAttributes
{
  declare id: string;
  declare account_id: string;
  declare created_by: number | null;
  declare provider: "openai" | "anthropic" | "openai_compatible";
  declare model: string;
  declare base_url: string | null;
  declare api_key: string;
  declare embeddings_api_key: string | null;
  declare system_prompt: string | null;
  declare is_active: boolean;
  declare auto_reply_enabled: boolean;
  declare auto_reply_max_per_conversation: number;
  declare handoff_agent_id: number | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaAiConfig.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    created_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    provider: {
      type: DataTypes.ENUM("openai", "anthropic", "openai_compatible"),
      allowNull: false,
    },
    model: { type: DataTypes.STRING(128), allowNull: false },
    base_url: { type: DataTypes.TEXT, allowNull: true },
    api_key: { type: DataTypes.TEXT, allowNull: false },
    embeddings_api_key: { type: DataTypes.TEXT, allowNull: true },
    system_prompt: { type: DataTypes.TEXT, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    auto_reply_enabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    auto_reply_max_per_conversation: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 3,
    },
    handoff_agent_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_ai_configs",
    underscored: true,
    timestamps: true,
  },
);

export default WaAiConfig;