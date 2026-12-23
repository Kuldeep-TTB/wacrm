import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAutomationPendingExecutionAttributes {
  id: string;
  account_id: string;
  automation_id: string;
  user_id: number;
  contact_id: string | null;
  log_id: string | null;
  parent_step_id: string | null;
  branch: "yes" | "no" | null;
  next_step_position: number;
  context: Record<string, unknown>;
  status:
    | "pending"
    | "running"
    | "done"
    | "failed"
    | "awaiting_reply"
    | "expired"
    | "superseded";
  run_at: Date;
  created_at: Date;
}

export type WaAutomationPendingExecutionCreationAttributes = Optional<
  WaAutomationPendingExecutionAttributes,
  | "contact_id"
  | "log_id"
  | "parent_step_id"
  | "branch"
  | "context"
  | "status"
  | "created_at"
>;

class WaAutomationPendingExecution
  extends Model<
    WaAutomationPendingExecutionAttributes,
    WaAutomationPendingExecutionCreationAttributes
  >
  implements WaAutomationPendingExecutionAttributes
{
  declare id: string;
  declare account_id: string;
  declare automation_id: string;
  declare user_id: number;
  declare contact_id: string | null;
  declare log_id: string | null;
  declare parent_step_id: string | null;
  declare branch: "yes" | "no" | null;
  declare next_step_position: number;
  declare context: Record<string, unknown>;
  declare status:
    | "pending"
    | "running"
    | "done"
    | "failed"
    | "awaiting_reply"
    | "expired"
    | "superseded";
  declare run_at: Date;
  declare readonly created_at: Date;
}

WaAutomationPendingExecution.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    automation_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    contact_id: { type: DataTypes.CHAR(36), allowNull: true },
    log_id: { type: DataTypes.CHAR(36), allowNull: true },
    parent_step_id: { type: DataTypes.CHAR(36), allowNull: true },
    branch: { type: DataTypes.ENUM("yes", "no"), allowNull: true },
    next_step_position: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    context: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    status: {
      type: DataTypes.ENUM(
        "pending",
        "running",
        "done",
        "failed",
        "awaiting_reply",
        "expired",
        "superseded",
      ),
      allowNull: false,
      defaultValue: "pending",
    },
    run_at: { type: DataTypes.DATE(3), allowNull: false },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_automation_pending_executions",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaAutomationPendingExecution;