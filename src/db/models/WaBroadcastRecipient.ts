import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export type WaRecipientStatus =
  | "pending"
  | "sent"
  | "delivered"
  | "read"
  | "replied"
  | "failed";

export interface WaBroadcastRecipientAttributes {
  id: string;
  broadcast_id: string;
  contact_id: string | null;
  status: WaRecipientStatus;
  whatsapp_message_id: string | null;
  wamid: string | null;
  template_params: unknown[] | null;
  sent_at: Date | null;
  delivered_at: Date | null;
  read_at: Date | null;
  replied_at: Date | null;
  error_message: string | null;
  created_at: Date;
}

export type WaBroadcastRecipientCreationAttributes = Optional<
  WaBroadcastRecipientAttributes,
  | "contact_id"
  | "status"
  | "whatsapp_message_id"
  | "wamid"
  | "template_params"
  | "sent_at"
  | "delivered_at"
  | "read_at"
  | "replied_at"
  | "error_message"
  | "created_at"
>;

class WaBroadcastRecipient
  extends Model<WaBroadcastRecipientAttributes, WaBroadcastRecipientCreationAttributes>
  implements WaBroadcastRecipientAttributes
{
  declare id: string;
  declare broadcast_id: string;
  declare contact_id: string | null;
  declare status: WaRecipientStatus;
  declare whatsapp_message_id: string | null;
  declare wamid: string | null;
  declare template_params: unknown[] | null;
  declare sent_at: Date | null;
  declare delivered_at: Date | null;
  declare read_at: Date | null;
  declare replied_at: Date | null;
  declare error_message: string | null;
  declare readonly created_at: Date;
}

WaBroadcastRecipient.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    broadcast_id: { type: DataTypes.CHAR(36), allowNull: false },
    contact_id: { type: DataTypes.CHAR(36), allowNull: true },
    status: {
      type: DataTypes.ENUM(
        "pending",
        "sent",
        "delivered",
        "read",
        "replied",
        "failed",
      ),
      allowNull: false,
      defaultValue: "pending",
    },
    whatsapp_message_id: { type: DataTypes.STRING(255), allowNull: true },
    wamid: { type: DataTypes.STRING(255), allowNull: true },
    template_params: { type: DataTypes.JSON, allowNull: true },
    sent_at: { type: DataTypes.DATE(3), allowNull: true },
    delivered_at: { type: DataTypes.DATE(3), allowNull: true },
    read_at: { type: DataTypes.DATE(3), allowNull: true },
    replied_at: { type: DataTypes.DATE(3), allowNull: true },
    error_message: { type: DataTypes.TEXT, allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_broadcast_recipients",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaBroadcastRecipient;