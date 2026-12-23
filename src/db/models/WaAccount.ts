import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAccountAttributes {
  id: string;
  name: string;
  owner_user_id: number;
  default_currency: string;
  reply_target_minutes: number;
  created_at: Date;
  updated_at: Date;
}

export type WaAccountCreationAttributes = Optional<
  WaAccountAttributes,
  "default_currency" | "reply_target_minutes" | "created_at" | "updated_at"
>;

class WaAccount
  extends Model<WaAccountAttributes, WaAccountCreationAttributes>
  implements WaAccountAttributes
{
  declare id: string;
  declare name: string;
  declare owner_user_id: number;
  declare default_currency: string;
  declare reply_target_minutes: number;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaAccount.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    owner_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    default_currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: "USD",
    },
    reply_target_minutes: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 5,
    },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_accounts",
    underscored: true,
    timestamps: true,
  },
);

export default WaAccount;