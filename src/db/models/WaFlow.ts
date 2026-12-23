import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaFlowAttributes {
  id: string;
  account_id: string;
  user_id: number;
  name: string;
  description: string | null;
  status: "draft" | "active" | "archived";
  trigger_type: "keyword" | "first_inbound_message" | "manual";
  trigger_config: Record<string, unknown>;
  entry_node_id: string | null;
  fallback_policy: Record<string, unknown>;
  execution_count: number;
  last_executed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type WaFlowCreationAttributes = Optional<
  WaFlowAttributes,
  | "description"
  | "status"
  | "trigger_config"
  | "entry_node_id"
  | "fallback_policy"
  | "execution_count"
  | "last_executed_at"
  | "created_at"
  | "updated_at"
>;

class WaFlow
  extends Model<WaFlowAttributes, WaFlowCreationAttributes>
  implements WaFlowAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare name: string;
  declare description: string | null;
  declare status: "draft" | "active" | "archived";
  declare trigger_type: "keyword" | "first_inbound_message" | "manual";
  declare trigger_config: Record<string, unknown>;
  declare entry_node_id: string | null;
  declare fallback_policy: Record<string, unknown>;
  declare execution_count: number;
  declare last_executed_at: Date | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaFlow.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM("draft", "active", "archived"),
      allowNull: false,
      defaultValue: "draft",
    },
    trigger_type: {
      type: DataTypes.ENUM("keyword", "first_inbound_message", "manual"),
      allowNull: false,
    },
    trigger_config: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    entry_node_id: { type: DataTypes.STRING(255), allowNull: true },
    fallback_policy: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {
        on_unknown_reply: "reprompt",
        max_reprompts: 2,
        on_timeout_hours: 24,
        on_exhaust: "handoff",
      },
    },
    execution_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    last_executed_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_flows",
    underscored: true,
    timestamps: true,
  },
);

export default WaFlow;