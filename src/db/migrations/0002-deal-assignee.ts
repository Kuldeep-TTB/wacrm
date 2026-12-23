import type { QueryInterface } from "sequelize";
import { DataTypes } from "sequelize";

/**
 * Restore Supabase-era deal assignee (profile UUID) for the pipelines UI.
 */
export async function up(qi: QueryInterface) {
  await qi.addColumn("wa_deals", "assigned_to", {
    type: DataTypes.CHAR(36),
    allowNull: true,
    references: { model: "wa_profiles", key: "id" },
    onUpdate: "CASCADE",
    onDelete: "SET NULL",
  });
  await qi.addIndex("wa_deals", ["assigned_to"], {
    name: "wa_deals_assigned_to",
  });
}

export async function down(qi: QueryInterface) {
  await qi.removeIndex("wa_deals", "wa_deals_assigned_to");
  await qi.removeColumn("wa_deals", "assigned_to");
}
