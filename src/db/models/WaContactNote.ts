import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaContactNoteAttributes {
  id: string;
  account_id: string;
  contact_id: string;
  user_id: number;
  note_text: string;
  created_at: Date;
}

export type WaContactNoteCreationAttributes = Optional<WaContactNoteAttributes, "created_at">;

class WaContactNote
  extends Model<WaContactNoteAttributes, WaContactNoteCreationAttributes>
  implements WaContactNoteAttributes
{
  declare id: string;
  declare account_id: string;
  declare contact_id: string;
  declare user_id: number;
  declare note_text: string;
  declare readonly created_at: Date;
}

WaContactNote.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    contact_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    note_text: { type: DataTypes.TEXT, allowNull: false },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_contact_notes",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaContactNote;