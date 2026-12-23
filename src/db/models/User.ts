import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface UserAttributes {
  id: number;
  name: string;
  email: string | null;
  username: string;
  password: string;
  token_hash: string | null;
  roleId: number;
  phoneNumber: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type UserCreationAttributes = Optional<
  UserAttributes,
  "id" | "email" | "token_hash" | "phoneNumber" | "createdAt" | "updatedAt"
>;

class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  declare id: number;
  declare name: string;
  declare email: string | null;
  declare username: string;
  declare password: string;
  declare token_hash: string | null;
  declare roleId: number;
  declare phoneNumber: string | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

User.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },
    name: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: true },
    username: { type: DataTypes.STRING, allowNull: false },
    password: { type: DataTypes.STRING, allowNull: false },
    token_hash: { type: DataTypes.STRING, allowNull: true },
    roleId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    phoneNumber: { type: DataTypes.STRING(255), allowNull: true },
    createdAt: DataTypes.DATE(3),
    updatedAt: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "users",
    timestamps: true,
    underscored: false,
  },
);

export default User;