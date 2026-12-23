import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaFlowRunEventAttributes {
  id: string;
  flow_run_id: string;
  event_type: string;
  node_key: string | null;
  payload: Record<string, unknown>;
  created_at: Date;
}

export type WaFlowRunEventCreationAttributes = Optional<
  WaFlowRunEventAttributes,
  "node_key" | "payload" | "created_at"
>;

class WaFlowRunEvent
  extends Model<WaFlowRunEventAttributes, WaFlowRunEventCreationAttributes>
  implements WaFlowRunEventAttributes
{
  declare id: string;
  declare flow_run_id: string;
  declare event_type: string;
  declare node_key: string | null;
  declare payload: Record<string, unknown>;
  declare readonly created_at: Date;
}

WaFlowRunEvent.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    flow_run_id: { type: DataTypes.CHAR(36), allowNull: false },
    event_type: { type: DataTypes.STRING(64), allowNull: false },
    node_key: { type: DataTypes.STRING(255), allowNull: true },
    payload: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_flow_run_events",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaFlowRunEvent;