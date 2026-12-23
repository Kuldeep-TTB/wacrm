import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaMemberPresenceAttributes {
  user_id: number;
  account_id: string;
  status: "online" | "away";
  last_seen_at: Date;
  created_at: Date;
  updated_at: Date;
}

export type WaMemberPresenceCreationAttributes = Optional<
  WaMemberPresenceAttributes,
  "status" | "last_seen_at" | "created_at" | "updated_at"
>;

class WaMemberPresence
  extends Model<WaMemberPresenceAttributes, WaMemberPresenceCreationAttributes>
  implements WaMemberPresenceAttributes
{
  declare user_id: number;
  declare account_id: string;
  declare status: "online" | "away";
  declare last_seen_at: Date;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaMemberPresence.init(
  {
    user_id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    status: {
      type: DataTypes.ENUM("online", "away"),
      allowNull: false,
      defaultValue: "online",
    },
    last_seen_at: { type: DataTypes.DATE(3), allowNull: false },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_member_presence",
    underscored: true,
    timestamps: true,
  },
);

export default WaMemberPresence;