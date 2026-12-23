import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAutomationStepAttributes {
  id: string;
  automation_id: string;
  parent_step_id: string | null;
  branch: "yes" | "no" | null;
  step_type: string;
  step_config: Record<string, unknown>;
  position: number;
  created_at: Date;
}

export type WaAutomationStepCreationAttributes = Optional<
  WaAutomationStepAttributes,
  "parent_step_id" | "branch" | "step_config" | "created_at"
>;

class WaAutomationStep
  extends Model<WaAutomationStepAttributes, WaAutomationStepCreationAttributes>
  implements WaAutomationStepAttributes
{
  declare id: string;
  declare automation_id: string;
  declare parent_step_id: string | null;
  declare branch: "yes" | "no" | null;
  declare step_type: string;
  declare step_config: Record<string, unknown>;
  declare position: number;
  declare readonly created_at: Date;
}

WaAutomationStep.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    automation_id: { type: DataTypes.CHAR(36), allowNull: false },
    parent_step_id: { type: DataTypes.CHAR(36), allowNull: true },
    branch: { type: DataTypes.ENUM("yes", "no"), allowNull: true },
    step_type: { type: DataTypes.STRING(64), allowNull: false },
    step_config: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    position: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_automation_steps",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaAutomationStep;