import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaCustomFieldAttributes {
  id: string;
  account_id: string;
  user_id: number;
  field_name: string;
  field_type: string;
  field_options: Record<string, unknown> | null;
  created_at: Date;
}

export type WaCustomFieldCreationAttributes = Optional<
  WaCustomFieldAttributes,
  "field_type" | "field_options" | "created_at"
>;

class WaCustomField
  extends Model<WaCustomFieldAttributes, WaCustomFieldCreationAttributes>
  implements WaCustomFieldAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare field_name: string;
  declare field_type: string;
  declare field_options: Record<string, unknown> | null;
  declare readonly created_at: Date;
}

WaCustomField.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    field_name: { type: DataTypes.TEXT, allowNull: false },
    field_type: {
      type: DataTypes.STRING(64),
      allowNull: false,
      defaultValue: "text",
    },
    field_options: { type: DataTypes.JSON, allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_custom_fields",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaCustomField;