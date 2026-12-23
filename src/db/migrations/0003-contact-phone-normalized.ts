import type { QueryInterface } from "sequelize";

/**
 * Postgres kept `contacts.phone_normalized` as a GENERATED column
 * (migration 022). MySQL stores a plain column, so existing rows and
 * app inserts left it NULL — country-code filters (`LIKE '91%'`) and
 * phone dedupe matched nothing. Backfill from `phone`.
 */
export async function up(qi: QueryInterface) {
  await qi.sequelize.query(`
    UPDATE wa_contacts
    SET phone_normalized = REGEXP_REPLACE(phone, '[^0-9]', '')
    WHERE phone IS NOT NULL
      AND phone <> ''
      AND (
        phone_normalized IS NULL
        OR phone_normalized = ''
        OR phone_normalized <> REGEXP_REPLACE(phone, '[^0-9]', '')
      )
  `);
}

export async function down(_qi: QueryInterface) {
  // Irreversible data fill — leaving values in place is safe.
}
