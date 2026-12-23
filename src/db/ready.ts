import sequelize from "./database";
import { initModels } from "./models";

let ready: Promise<void> | null = null;

/**
 * Idempotent DB bootstrap for Next.js route handlers.
 * Models + authenticate only. Schema changes go through `npm run db:migrate`
 * (set WA_AUTO_MIGRATE=true to also run Umzug on boot).
 */
export async function ensureDbReady(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      initModels();
      await sequelize.authenticate();
      if (process.env.WA_AUTO_MIGRATE === "true") {
        const { runMigrations } = await import("./umzug");
        await runMigrations();
      }
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
