import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaApiKeyAttributes {
  id: string;
  account_id: string;
  created_by: number | null;
  name: string;
  key_prefix: string;
  key_hash: string;
  scopes: string[];
  last_used_at: Date | null;
  expires_at: Date | null;
  revoked_at: Date | null;
  created_at: Date;
}

export type WaApiKeyCreationAttributes = Optional<
  WaApiKeyAttributes,
  "created_by" | "scopes" | "last_used_at" | "expires_at" | "revoked_at" | "created_at"
>;

class WaApiKey
  extends Model<WaApiKeyAttributes, WaApiKeyCreationAttributes>
  implements WaApiKeyAttributes
{
  declare id: string;
  declare account_id: string;
  declare created_by: number | null;
  declare name: string;
  declare key_prefix: string;
  declare key_hash: string;
  declare scopes: string[];
  declare last_used_at: Date | null;
  declare expires_at: Date | null;
  declare revoked_at: Date | null;
  declare readonly created_at: Date;
}

WaApiKey.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    created_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    key_prefix: { type: DataTypes.STRING(64), allowNull: false },
    key_hash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
    scopes: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    last_used_at: { type: DataTypes.DATE(3), allowNull: true },
    expires_at: { type: DataTypes.DATE(3), allowNull: true },
    revoked_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_api_keys",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaApiKey;