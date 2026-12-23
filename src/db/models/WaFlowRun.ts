import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaFlowRunAttributes {
  id: string;
  account_id: string;
  flow_id: string;
  user_id: number;
  contact_id: string | null;
  conversation_id: string | null;
  status:
    | "active"
    | "completed"
    | "handed_off"
    | "timed_out"
    | "paused_by_agent"
    | "failed";
  current_node_key: string | null;
  last_prompt_message_id: string | null;
  vars: Record<string, unknown>;
  reprompt_count: number;
  started_at: Date;
  last_advanced_at: Date;
  ended_at: Date | null;
  end_reason: string | null;
}

export type WaFlowRunCreationAttributes = Optional<
  WaFlowRunAttributes,
  | "contact_id"
  | "conversation_id"
  | "status"
  | "current_node_key"
  | "last_prompt_message_id"
  | "vars"
  | "reprompt_count"
  | "started_at"
  | "last_advanced_at"
  | "ended_at"
  | "end_reason"
>;

class WaFlowRun
  extends Model<WaFlowRunAttributes, WaFlowRunCreationAttributes>
  implements WaFlowRunAttributes
{
  declare id: string;
  declare account_id: string;
  declare flow_id: string;
  declare user_id: number;
  declare contact_id: string | null;
  declare conversation_id: string | null;
  declare status:
    | "active"
    | "completed"
    | "handed_off"
    | "timed_out"
    | "paused_by_agent"
    | "failed";
  declare current_node_key: string | null;
  declare last_prompt_message_id: string | null;
  declare vars: Record<string, unknown>;
  declare reprompt_count: number;
  declare started_at: Date;
  declare last_advanced_at: Date;
  declare ended_at: Date | null;
  declare end_reason: string | null;
}

WaFlowRun.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    flow_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    contact_id: { type: DataTypes.CHAR(36), allowNull: true },
    conversation_id: { type: DataTypes.CHAR(36), allowNull: true },
    status: {
      type: DataTypes.ENUM(
        "active",
        "completed",
        "handed_off",
        "timed_out",
        "paused_by_agent",
        "failed",
      ),
      allowNull: false,
      defaultValue: "active",
    },
    current_node_key: { type: DataTypes.STRING(255), allowNull: true },
    last_prompt_message_id: { type: DataTypes.CHAR(36), allowNull: true },
    vars: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    reprompt_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    started_at: { type: DataTypes.DATE(3), allowNull: false },
    last_advanced_at: { type: DataTypes.DATE(3), allowNull: false },
    ended_at: { type: DataTypes.DATE(3), allowNull: true },
    end_reason: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    sequelize,
    tableName: "wa_flow_runs",
    underscored: true,
    timestamps: false,
  },
);

export default WaFlowRun;