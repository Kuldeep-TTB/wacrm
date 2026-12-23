import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaContactCustomValueAttributes {
  id: string;
  contact_id: string;
  custom_field_id: string;
  value: string | null;
  created_at: Date;
}

export type WaContactCustomValueCreationAttributes = Optional<
  WaContactCustomValueAttributes,
  "value" | "created_at"
>;

class WaContactCustomValue
  extends Model<WaContactCustomValueAttributes, WaContactCustomValueCreationAttributes>
  implements WaContactCustomValueAttributes
{
  declare id: string;
  declare contact_id: string;
  declare custom_field_id: string;
  declare value: string | null;
  declare readonly created_at: Date;
}

WaContactCustomValue.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    contact_id: { type: DataTypes.CHAR(36), allowNull: false },
    custom_field_id: { type: DataTypes.CHAR(36), allowNull: false },
    value: { type: DataTypes.TEXT, allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_contact_custom_values",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaContactCustomValue;