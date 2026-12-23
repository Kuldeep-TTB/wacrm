import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAutomationLogAttributes {
  id: string;
  account_id: string;
  automation_id: string;
  user_id: number;
  contact_id: string | null;
  trigger_event: string;
  steps_executed: unknown[];
  status: "success" | "partial" | "failed";
  error_message: string | null;
  created_at: Date;
}

export type WaAutomationLogCreationAttributes = Optional<
  WaAutomationLogAttributes,
  "contact_id" | "steps_executed" | "error_message" | "created_at"
>;

class WaAutomationLog
  extends Model<WaAutomationLogAttributes, WaAutomationLogCreationAttributes>
  implements WaAutomationLogAttributes
{
  declare id: string;
  declare account_id: string;
  declare automation_id: string;
  declare user_id: number;
  declare contact_id: string | null;
  declare trigger_event: string;
  declare steps_executed: unknown[];
  declare status: "success" | "partial" | "failed";
  declare error_message: string | null;
  declare readonly created_at: Date;
}

WaAutomationLog.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    automation_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    contact_id: { type: DataTypes.CHAR(36), allowNull: true },
    trigger_event: { type: DataTypes.TEXT, allowNull: false },
    steps_executed: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    status: {
      type: DataTypes.ENUM("success", "partial", "failed"),
      allowNull: false,
    },
    error_message: { type: DataTypes.TEXT, allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_automation_logs",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaAutomationLog;