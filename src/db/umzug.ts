import { SequelizeStorage, Umzug } from "umzug";

import sequelize from "./database";
import { WA_MIGRATIONS } from "./migrations";

/**
 * Umzug runner for Next.js (`WA_AUTO_MIGRATE`). Migrations are statically
 * imported so webpack can bundle them — dynamic `import(file://…)` fails
 * inside the Next server with MODULE_NOT_FOUND.
 *
 * CLI: use `npm run db:migrate` (`scripts/migrate.mts`), which loads the
 * same files via Node's native ESM loader.
 */
const umzug = new Umzug({
  migrations: WA_MIGRATIONS.map((migration) => ({
    name: migration.name,
    up: async ({ context }) => migration.up(context),
    down: async ({ context }) => {
      if (!migration.down) {
        throw new Error(`Migration ${migration.name} has no down()`);
      }
      return migration.down(context);
    },
  })),
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({
    sequelize,
    modelName: "WaSequelizeMigrations",
    tableName: "wa_sequelizemigrations",
  }),
  logger: console,
});

export const runMigrations = async () => {
  const migrations = await umzug.up();
  return migrations;
};
