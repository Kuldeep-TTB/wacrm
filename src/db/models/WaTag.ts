import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaTagAttributes {
  id: string;
  account_id: string;
  user_id: number;
  name: string;
  color: string;
  created_at: Date;
}

export type WaTagCreationAttributes = Optional<
  WaTagAttributes,
  "color" | "created_at"
>;

class WaTag extends Model<WaTagAttributes, WaTagCreationAttributes> implements WaTagAttributes {
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare name: string;
  declare color: string;
  declare readonly created_at: Date;
}

WaTag.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    color: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "#3b82f6",
    },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_tags",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaTag;