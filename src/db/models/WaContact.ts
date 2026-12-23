import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";
import { phoneNormalizedFromPhone } from "@/lib/contacts/phone-normalized";

export interface WaContactAttributes {
  id: string;
  account_id: string;
  user_id: number;
  phone: string;
  phone_normalized: string | null;
  name: string | null;
  email: string | null;
  company: string | null;
  avatar_url: string | null;
  wa_user_id: string | null;
  wa_parent_user_id: string | null;
  wa_username: string | null;
  referral_source: Record<string, unknown> | null;
  referral_received_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type WaContactCreationAttributes = Optional<
  WaContactAttributes,
  | "phone_normalized"
  | "name"
  | "email"
  | "company"
  | "avatar_url"
  | "wa_user_id"
  | "wa_parent_user_id"
  | "wa_username"
  | "referral_source"
  | "referral_received_at"
  | "created_at"
  | "updated_at"
>;

class WaContact
  extends Model<WaContactAttributes, WaContactCreationAttributes>
  implements WaContactAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare phone: string;
  declare phone_normalized: string | null;
  declare name: string | null;
  declare email: string | null;
  declare company: string | null;
  declare avatar_url: string | null;
  declare wa_user_id: string | null;
  declare wa_parent_user_id: string | null;
  declare wa_username: string | null;
  declare referral_source: Record<string, unknown> | null;
  declare referral_received_at: Date | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaContact.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    phone: { type: DataTypes.TEXT, allowNull: false },
    phone_normalized: { type: DataTypes.STRING(32), allowNull: true },
    name: { type: DataTypes.TEXT, allowNull: true },
    email: { type: DataTypes.TEXT, allowNull: true },
    company: { type: DataTypes.TEXT, allowNull: true },
    avatar_url: { type: DataTypes.TEXT, allowNull: true },
    wa_user_id: { type: DataTypes.STRING(255), allowNull: true },
    wa_parent_user_id: { type: DataTypes.STRING(255), allowNull: true },
    wa_username: { type: DataTypes.STRING(255), allowNull: true },
    referral_source: { type: DataTypes.JSON, allowNull: true },
    referral_received_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_contacts",
    underscored: true,
    timestamps: true,
    hooks: {
      beforeValidate(instance) {
        if (instance.isNewRecord || instance.changed("phone")) {
          instance.phone_normalized = phoneNormalizedFromPhone(instance.phone);
        }
      },
    },
  },
);

export default WaContact;