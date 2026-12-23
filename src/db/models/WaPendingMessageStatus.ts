import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaPendingMessageStatusAttributes {
  id: string;
  account_id: string;
  wamid: string;
  status: string;
  error_code: number | null;
  error_title: string | null;
  error_details: string | null;
  status_at: Date | null;
  payload: Record<string, unknown> | null;
  created_at: Date;
}

export type WaPendingMessageStatusCreationAttributes = Optional<
  WaPendingMessageStatusAttributes,
  | "error_code"
  | "error_title"
  | "error_details"
  | "status_at"
  | "payload"
  | "created_at"
>;

class WaPendingMessageStatus
  extends Model<WaPendingMessageStatusAttributes, WaPendingMessageStatusCreationAttributes>
  implements WaPendingMessageStatusAttributes
{
  declare id: string;
  declare account_id: string;
  declare wamid: string;
  declare status: string;
  declare error_code: number | null;
  declare error_title: string | null;
  declare error_details: string | null;
  declare status_at: Date | null;
  declare payload: Record<string, unknown> | null;
  declare readonly created_at: Date;
}

WaPendingMessageStatus.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    wamid: { type: DataTypes.STRING(255), allowNull: false },
    status: { type: DataTypes.STRING(32), allowNull: false },
    error_code: { type: DataTypes.INTEGER, allowNull: true },
    error_title: { type: DataTypes.TEXT, allowNull: true },
    error_details: { type: DataTypes.TEXT, allowNull: true },
    status_at: { type: DataTypes.DATE(3), allowNull: true },
    payload: { type: DataTypes.JSON, allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_pending_message_statuses",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaPendingMessageStatus;