import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaWebhookEndpointAttributes {
  id: string;
  account_id: string;
  created_by: number | null;
  url: string;
  secret: string;
  events: string[];
  is_active: boolean;
  last_delivery_at: Date | null;
  failure_count: number;
  created_at: Date;
}

export type WaWebhookEndpointCreationAttributes = Optional<
  WaWebhookEndpointAttributes,
  | "created_by"
  | "events"
  | "is_active"
  | "last_delivery_at"
  | "failure_count"
  | "created_at"
>;

class WaWebhookEndpoint
  extends Model<WaWebhookEndpointAttributes, WaWebhookEndpointCreationAttributes>
  implements WaWebhookEndpointAttributes
{
  declare id: string;
  declare account_id: string;
  declare created_by: number | null;
  declare url: string;
  declare secret: string;
  declare events: string[];
  declare is_active: boolean;
  declare last_delivery_at: Date | null;
  declare failure_count: number;
  declare readonly created_at: Date;
}

WaWebhookEndpoint.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    created_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    url: { type: DataTypes.TEXT, allowNull: false },
    secret: { type: DataTypes.TEXT, allowNull: false },
    events: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    last_delivery_at: { type: DataTypes.DATE(3), allowNull: true },
    failure_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_webhook_endpoints",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaWebhookEndpoint;