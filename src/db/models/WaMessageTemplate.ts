import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../database";

export interface WaMessageTemplateAttributes {
  id: string;
  account_id: string;
  user_id: number;
  name: string;
  category: string;
  language: string | null;
  header_type: string | null;
  header_content: string | null;
  header_handle: string | null;
  header_media_url: string | null;
  body_text: string;
  footer_text: string | null;
  buttons: unknown[] | null;
  sample_values: Record<string, unknown> | null;
  status: string;
  meta_template_id: string | null;
  meta_id: string | null;
  meta_status: string | null;
  rejection_reason: string | null;
  quality_score: string | null;
  submission_error: string | null;
  last_submitted_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type WaMessageTemplateCreationAttributes = Optional<
  WaMessageTemplateAttributes,
  | "category"
  | "language"
  | "header_type"
  | "header_content"
  | "header_handle"
  | "header_media_url"
  | "footer_text"
  | "buttons"
  | "sample_values"
  | "status"
  | "meta_template_id"
  | "meta_id"
  | "meta_status"
  | "rejection_reason"
  | "quality_score"
  | "submission_error"
  | "last_submitted_at"
  | "created_at"
  | "updated_at"
>;

class WaMessageTemplate
  extends Model<WaMessageTemplateAttributes, WaMessageTemplateCreationAttributes>
  implements WaMessageTemplateAttributes
{
  declare id: string;
  declare account_id: string;
  declare user_id: number;
  declare name: string;
  declare category: string;
  declare language: string | null;
  declare header_type: string | null;
  declare header_content: string | null;
  declare header_handle: string | null;
  declare header_media_url: string | null;
  declare body_text: string;
  declare footer_text: string | null;
  declare buttons: unknown[] | null;
  declare sample_values: Record<string, unknown> | null;
  declare status: string;
  declare meta_template_id: string | null;
  declare meta_id: string | null;
  declare meta_status: string | null;
  declare rejection_reason: string | null;
  declare quality_score: string | null;
  declare submission_error: string | null;
  declare last_submitted_at: Date | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

WaMessageTemplate.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    account_id: { type: DataTypes.CHAR(36), allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    category: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "Marketing",
    },
    language: { type: DataTypes.STRING(16), allowNull: true, defaultValue: "en_US" },
    header_type: { type: DataTypes.STRING(32), allowNull: true },
    header_content: { type: DataTypes.TEXT, allowNull: true },
    header_handle: { type: DataTypes.TEXT, allowNull: true },
    header_media_url: { type: DataTypes.TEXT, allowNull: true },
    body_text: { type: DataTypes.TEXT, allowNull: false },
    footer_text: { type: DataTypes.TEXT, allowNull: true },
    buttons: { type: DataTypes.JSON, allowNull: true },
    sample_values: { type: DataTypes.JSON, allowNull: true },
    status: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "DRAFT",
    },
    meta_template_id: { type: DataTypes.STRING(255), allowNull: true },
    meta_id: { type: DataTypes.STRING(255), allowNull: true },
    meta_status: { type: DataTypes.STRING(64), allowNull: true },
    rejection_reason: { type: DataTypes.TEXT, allowNull: true },
    quality_score: { type: DataTypes.STRING(16), allowNull: true },
    submission_error: { type: DataTypes.TEXT, allowNull: true },
    last_submitted_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: DataTypes.DATE(3),
    updated_at: DataTypes.DATE(3),
  },
  {
    sequelize,
    tableName: "wa_message_templates",
    underscored: true,
    timestamps: true,
  },
);

export default WaMessageTemplate;