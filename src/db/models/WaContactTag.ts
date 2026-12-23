import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaContactTagAttributes {
  id: string;
  contact_id: string;
  tag_id: string;
  created_at: Date;
}

export type WaContactTagCreationAttributes = Optional<WaContactTagAttributes, "created_at">;

class WaContactTag
  extends Model<WaContactTagAttributes, WaContactTagCreationAttributes>
  implements WaContactTagAttributes
{
  declare id: string;
  declare contact_id: string;
  declare tag_id: string;
  declare readonly created_at: Date;
}

WaContactTag.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    contact_id: { type: DataTypes.CHAR(36), allowNull: false },
    tag_id: { type: DataTypes.CHAR(36), allowNull: false },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_contact_tags",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaContactTag;