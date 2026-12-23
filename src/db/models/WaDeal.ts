import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaDealAttributes {
  id: string;
  account_id: string;
  user_id: number;
  pipeline_id: string;
  stage_id: string;
  contact_id: string | null;
  conversation_id: string | null;
  assigned_to: string | null;
  title: string;
  value: string;
  currency: string | null;
  notes: string | null;
  expected_close_date: string | null;
  status: string;
  closed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type WaDealCreationAttributes = Optional<
  WaDealAttributes,
  | "contact_id"
  | "conversation_id"
  | "assigned_to"
  | "value"
  | "currency"
  | "notes"
  | "expected_close_date"
  | "status"
  | "closed_at"
  | "created_at"
  | "updated_at"
>;

class WaDeal extends Model<WaDealAttributes, WaDealCreationAttributes> implements WaDealAttributes {
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare pipeline_id: string;
  declare stage_id: string;
  declare contact_id: string | null;
  declare conversation_id: string | null;
  declare assigned_to: string | null;
  declare title: string;
  declare value: string;
  declare currency: string | null;
  declare notes: string | null;
  declare expected_close_date: string | null;
  declare status: string;
  declare closed_at: Date | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaDeal.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    pipeline_id: { type: DataTypes.CHAR(36), allowNull: false },
    stage_id: { type: DataTypes.CHAR(36), allowNull: false },
    contact_id: { type: DataTypes.CHAR(36), allowNull: true },
    conversation_id: { type: DataTypes.CHAR(36), allowNull: true },
    assigned_to: { type: DataTypes.CHAR(36), allowNull: true },
    title: { type: DataTypes.TEXT, allowNull: false },
    value: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    currency: { type: DataTypes.STRING(3), allowNull: true, defaultValue: "USD" },
    notes: { type: DataTypes.TEXT, allowNull: true },
    expected_close_date: { type: DataTypes.DATEONLY, allowNull: true },
    status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "active" },
    closed_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_deals",
    underscored: true,
    timestamps: true,
  },
);

export default WaDeal;