import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAutomationAttributes {
  id: string;
  account_id: string;
  user_id: number;
  name: string;
  description: string | null;
  trigger_type: string;
  trigger_config: Record<string, unknown>;
  is_active: boolean;
  execution_count: number;
  last_executed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type WaAutomationCreationAttributes = Optional<
  WaAutomationAttributes,
  | "description"
  | "trigger_config"
  | "is_active"
  | "execution_count"
  | "last_executed_at"
  | "created_at"
  | "updated_at"
>;

class WaAutomation
  extends Model<WaAutomationAttributes, WaAutomationCreationAttributes>
  implements WaAutomationAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare name: string;
  declare description: string | null;
  declare trigger_type: string;
  declare trigger_config: Record<string, unknown>;
  declare is_active: boolean;
  declare execution_count: number;
  declare last_executed_at: Date | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaAutomation.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    trigger_type: { type: DataTypes.STRING(64), allowNull: false },
    trigger_config: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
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
    tableName: "wa_automations",
    underscored: true,
    timestamps: true,
  },
);

export default WaAutomation;