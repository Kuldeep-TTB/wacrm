import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaMessageReactionAttributes {
  id: string;
  message_id: string;
  conversation_id: string;
  actor_type: "customer" | "agent";
  actor_id: number | null;
  emoji: string;
  created_at: Date;
  updated_at: Date;
}

export type WaMessageReactionCreationAttributes = Optional<
  WaMessageReactionAttributes,
  "actor_id" | "created_at" | "updated_at"
>;

class WaMessageReaction
  extends Model<WaMessageReactionAttributes, WaMessageReactionCreationAttributes>
  implements WaMessageReactionAttributes
{
  declare id: string;
  declare message_id: string;
  declare conversation_id: string;
  declare actor_type: "customer" | "agent";
  declare actor_id: number | null;
  declare emoji: string;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaMessageReaction.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    message_id: { type: DataTypes.CHAR(36), allowNull: false },
    conversation_id: { type: DataTypes.CHAR(36), allowNull: false },
    actor_type: {
      type: DataTypes.ENUM("customer", "agent"),
      allowNull: false,
    },
    actor_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    emoji: { type: DataTypes.STRING(32), allowNull: false },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_message_reactions",
    underscored: true,
    timestamps: true,
  },
);

export default WaMessageReaction;