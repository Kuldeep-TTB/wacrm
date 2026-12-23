import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAiKnowledgeDocumentAttributes {
  id: string;
  account_id: string;
  created_by: number | null;
  title: string;
  content: string;
  created_at: Date;
  updated_at: Date;
}

export type WaAiKnowledgeDocumentCreationAttributes = Optional<
  WaAiKnowledgeDocumentAttributes,
  "created_by" | "created_at" | "updated_at"
>;

class WaAiKnowledgeDocument
  extends Model<WaAiKnowledgeDocumentAttributes, WaAiKnowledgeDocumentCreationAttributes>
  implements WaAiKnowledgeDocumentAttributes
{
  declare id: string;
  declare account_id: string;
  declare created_by: number | null;
  declare title: string;
  declare content: string;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaAiKnowledgeDocument.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    created_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    title: { type: DataTypes.TEXT, allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_ai_knowledge_documents",
    underscored: true,
    timestamps: true,
  },
);

export default WaAiKnowledgeDocument;