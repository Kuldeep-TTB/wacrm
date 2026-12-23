import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaPipelineAttributes {
  id: string;
  account_id: string;
  user_id: number;
  name: string;
  created_at: Date;
}

export type WaPipelineCreationAttributes = Optional<WaPipelineAttributes, "created_at">;

class WaPipeline
  extends Model<WaPipelineAttributes, WaPipelineCreationAttributes>
  implements WaPipelineAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare name: string;
  declare readonly created_at: Date;
}

WaPipeline.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_pipelines",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaPipeline;