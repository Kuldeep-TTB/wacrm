import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export type WaAccountRole = "owner" | "admin" | "agent" | "viewer";

export interface WaProfileAttributes {
  id: string;
  user_id: number;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: string;
  beta_features: string[];
  account_id: string;
  account_role: WaAccountRole;
  created_at: Date;
  updated_at: Date;
}

export type WaProfileCreationAttributes = Optional<
  WaProfileAttributes,
  "avatar_url" | "role" | "beta_features" | "created_at" | "updated_at"
>;

class WaProfile
  extends Model<WaProfileAttributes, WaProfileCreationAttributes>
  implements WaProfileAttributes
{
  declare id: string;
  declare user_id: number;
  declare full_name: string;
  declare email: string;
  declare avatar_url: string | null;
  declare role: string;
  declare beta_features: string[];
  declare account_id: string;
  declare account_role: WaAccountRole;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaProfile.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
    full_name: { type: DataTypes.STRING(512), allowNull: false },
    email: { type: DataTypes.STRING(512), allowNull: false },
    avatar_url: { type: DataTypes.TEXT, allowNull: true },
    role: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "user" },
    beta_features: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    account_role: {
      type: DataTypes.ENUM("owner", "admin", "agent", "viewer"),
      allowNull: false,
    },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_profiles",
    underscored: true,
    timestamps: true,
  },
);

export default WaProfile;