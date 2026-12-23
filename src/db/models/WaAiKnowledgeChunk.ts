import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaAiKnowledgeChunkAttributes {
  id: string;
  document_id: string;
  account_id: string;
  chunk_index: number;
  content: string;
  embedding: number[] | null;
  created_at: Date;
}

export type WaAiKnowledgeChunkCreationAttributes = Optional<
  WaAiKnowledgeChunkAttributes,
  "chunk_index" | "embedding" | "created_at"
>;

class WaAiKnowledgeChunk
  extends Model<WaAiKnowledgeChunkAttributes, WaAiKnowledgeChunkCreationAttributes>
  implements WaAiKnowledgeChunkAttributes
{
  declare id: string;
  declare document_id: string;
  declare account_id: string;
  declare chunk_index: number;
  declare content: string;
  declare embedding: number[] | null;
  declare readonly created_at: Date;
}

WaAiKnowledgeChunk.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    document_id: { type: DataTypes.CHAR(36), allowNull: false },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    chunk_index: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    content: { type: DataTypes.TEXT, allowNull: false },
    embedding: { type: DataTypes.JSON, allowNull: true },
    created_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_ai_knowledge_chunks",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  },
);

export default WaAiKnowledgeChunk;