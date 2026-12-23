import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export type WaBroadcastStatus = "draft" | "scheduled" | "sending" | "sent" | "failed";

export interface WaBroadcastAttributes {
  id: string;
  account_id: string;
  user_id: number;
  name: string;
  template_name: string;
  template_language: string;
  template_variables: Record<string, unknown> | null;
  audience_filter: Record<string, unknown> | null;
  params: Record<string, unknown> | null;
  scheduled_at: Date | null;
  status: WaBroadcastStatus;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  replied_count: number;
  failed_count: number;
  delivery_locked_at: Date | null;
  delivery_lease_until: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type WaBroadcastCreationAttributes = Optional<
  WaBroadcastAttributes,
  | "template_language"
  | "template_variables"
  | "audience_filter"
  | "params"
  | "scheduled_at"
  | "status"
  | "total_recipients"
  | "sent_count"
  | "delivered_count"
  | "read_count"
  | "replied_count"
  | "failed_count"
  | "delivery_locked_at"
  | "delivery_lease_until"
  | "created_at"
  | "updated_at"
>;

class WaBroadcast
  extends Model<WaBroadcastAttributes, WaBroadcastCreationAttributes>
  implements WaBroadcastAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare name: string;
  declare template_name: string;
  declare template_language: string;
  declare template_variables: Record<string, unknown> | null;
  declare audience_filter: Record<string, unknown> | null;
  declare params: Record<string, unknown> | null;
  declare scheduled_at: Date | null;
  declare status: WaBroadcastStatus;
  declare total_recipients: number;
  declare sent_count: number;
  declare delivered_count: number;
  declare read_count: number;
  declare replied_count: number;
  declare failed_count: number;
  declare delivery_locked_at: Date | null;
  declare delivery_lease_until: Date | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaBroadcast.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    template_name: { type: DataTypes.TEXT, allowNull: false },
    template_language: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: "en_US",
    },
    template_variables: { type: DataTypes.JSON, allowNull: true },
    audience_filter: { type: DataTypes.JSON, allowNull: true },
    params: { type: DataTypes.JSON, allowNull: true },
    scheduled_at: { type: DataTypes.DATE(3), allowNull: true },
    status: {
      type: DataTypes.ENUM("draft", "scheduled", "sending", "sent", "failed"),
      allowNull: false,
      defaultValue: "draft",
    },
    total_recipients: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    sent_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    delivered_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    read_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    replied_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    failed_count: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    delivery_locked_at: { type: DataTypes.DATE(3), allowNull: true },
    delivery_lease_until: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_broadcasts",
    underscored: true,
    timestamps: true,
  },
);

export default WaBroadcast;