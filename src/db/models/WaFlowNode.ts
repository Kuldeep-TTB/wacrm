import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaFlowNodeAttributes {
  id: string;
  flow_id: string;
  node_key: string;
  node_type: string;
  config: Record<string, unknown>;
  position_x: number;
  position_y: number;
  created_at: Date;
}

export type WaFlowNodeCreationAttributes = Optional<
  WaFlowNodeAttributes,
  "config" | "position_x" | "position_y" | "created_at"
>;

class WaFlowNode
  extends Model<WaFlowNodeAttributes, WaFlowNodeCreationAttributes>
  implements WaFlowNodeAttributes
{
  declare id: string;
  declare flow_id: string;
  declare node_key: string;
  declare node_type: string;
  declare config: Record<string, unknown>;
  declare position_x: number;
  declare position_y: number;
  declare readonly created_at: Date;
}

WaFlowNode.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    flow_id: { type: DataTypes.CHAR(36), allowNull: false },
    node_key: { type: DataTypes.STRING(255), allowNull: false },
    node_type: { type: DataTypes.STRING(64), allowNull: false },
    config: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    position_x: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    position_y: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_flow_nodes",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaFlowNode;