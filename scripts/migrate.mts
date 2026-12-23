/**
 * Apply wa_* Umzug migrations from the CLI.
 *
 * Standalone from Next.js — uses Node's TypeScript strip + explicit
 * .ts extensions so ESM resolution works without tsx. Keep migration
 * names identical to `src/db/migrations/index.ts` (WA_MIGRATIONS).
 */
import { Sequelize } from "sequelize";
import { SequelizeStorage, Umzug } from "umzug";
import path from "node:path";
import { pathToFileURL } from "node:url";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set (check .env.local)`);
  }
  return value;
}

const sequelize = new Sequelize(
  required("DB_NAME"),
  required("DB_USER"),
  process.env.DB_PASSWORD ?? "",
  {
    host: required("DB_HOST"),
    dialect: "mysql",
    logging: console.log,
  },
);

const migrationsGlob = path
  .join(process.cwd(), "src", "db", "migrations", "*.ts")
  .replace(/\\/g, "/");

const umzug = new Umzug({
  migrations: {
    glob: [migrationsGlob, { ignore: ["**/index.ts"] }],
    resolve: ({ name, path: filePath, context }) => ({
      name,
      up: async () => {
        const mod = await import(pathToFileURL(filePath as string).href);
        return (mod.up ?? mod.default?.up)(context);
      },
      down: async () => {
        const mod = await import(pathToFileURL(filePath as string).href);
        return (mod.down ?? mod.default?.down)(context);
      },
    }),
  },
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({
    sequelize,
    modelName: "WaSequelizeMigrations",
    tableName: "wa_sequelizemigrations",
  }),
  logger: console,
});

await sequelize.authenticate();
const ran = await umzug.up();
console.log(
  ran.length === 0
    ? "No pending wa_* migrations."
    : `Applied ${ran.length} migration(s): ${ran.map((m) => m.name).join(", ")}`,
);
await sequelize.close();
process.exit(0);
