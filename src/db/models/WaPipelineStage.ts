import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaPipelineStageAttributes {
  id: string;
  pipeline_id: string;
  name: string;
  position: number;
  color: string;
  created_at: Date;
}

export type WaPipelineStageCreationAttributes = Optional<
  WaPipelineStageAttributes,
  "position" | "color" | "created_at"
>;

class WaPipelineStage
  extends Model<WaPipelineStageAttributes, WaPipelineStageCreationAttributes>
  implements WaPipelineStageAttributes
{
  declare id: string;
  declare pipeline_id: string;
  declare name: string;
  declare position: number;
  declare color: string;
  declare readonly created_at: Date;
}

WaPipelineStage.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    pipeline_id: { type: DataTypes.CHAR(36), allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    position: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    color: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "#3b82f6",
    },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_pipeline_stages",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaPipelineStage;