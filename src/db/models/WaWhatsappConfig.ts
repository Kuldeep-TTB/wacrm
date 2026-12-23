import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaWhatsappConfigAttributes {
  id: string;
  account_id: string;
  user_id: number;
  phone_number_id: string;
  waba_id: string | null;
  access_token: string;
  verify_token: string | null;
  status: "connected" | "disconnected";
  connected_at: Date | null;
  registered_at: Date | null;
  subscribed_apps_at: Date | null;
  last_registration_error: string | null;
  is_registered: boolean;
  registration_pin_encrypted: string | null;
  mirror_inbound_media: boolean;
  app_secret_binding: string | null;
  created_at: Date;
  updated_at: Date;
}

export type WaWhatsappConfigCreationAttributes = Optional<
  WaWhatsappConfigAttributes,
  | "waba_id"
  | "verify_token"
  | "status"
  | "connected_at"
  | "registered_at"
  | "subscribed_apps_at"
  | "last_registration_error"
  | "is_registered"
  | "registration_pin_encrypted"
  | "mirror_inbound_media"
  | "app_secret_binding"
  | "created_at"
  | "updated_at"
>;

class WaWhatsappConfig
  extends Model<WaWhatsappConfigAttributes, WaWhatsappConfigCreationAttributes>
  implements WaWhatsappConfigAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare phone_number_id: string;
  declare waba_id: string | null;
  declare access_token: string;
  declare verify_token: string | null;
  declare status: "connected" | "disconnected";
  declare connected_at: Date | null;
  declare registered_at: Date | null;
  declare subscribed_apps_at: Date | null;
  declare last_registration_error: string | null;
  declare is_registered: boolean;
  declare registration_pin_encrypted: string | null;
  declare mirror_inbound_media: boolean;
  declare app_secret_binding: string | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaWhatsappConfig.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    phone_number_id: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    waba_id: { type: DataTypes.STRING(255), allowNull: true },
    access_token: { type: DataTypes.TEXT, allowNull: false },
    verify_token: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM("connected", "disconnected"),
      allowNull: false,
      defaultValue: "disconnected",
    },
    connected_at: { type: DataTypes.DATE(3), allowNull: true },
    registered_at: { type: DataTypes.DATE(3), allowNull: true },
    subscribed_apps_at: { type: DataTypes.DATE(3), allowNull: true },
    last_registration_error: { type: DataTypes.TEXT, allowNull: true },
    is_registered: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    registration_pin_encrypted: { type: DataTypes.TEXT, allowNull: true },
    mirror_inbound_media: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    app_secret_binding: { type: DataTypes.TEXT, allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_whatsapp_config",
    underscored: true,
    timestamps: true,
  },
);

export default WaWhatsappConfig;