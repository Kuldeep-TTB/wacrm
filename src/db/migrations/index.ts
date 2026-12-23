import type { QueryInterface } from "sequelize";

import * as m0001 from "./0001-wa-core";
import * as m0002 from "./0002-deal-assignee";
import * as m0003 from "./0003-contact-phone-normalized";

export type WaMigration = {
  /** Must match historical Umzug `name` values (include `.ts` suffix). */
  name: string;
  up: (qi: QueryInterface) => Promise<void>;
  down?: (qi: QueryInterface) => Promise<void>;
};

/**
 * Ordered wa_* schema migrations. Static imports so Next.js/webpack
 * (and `WA_AUTO_MIGRATE`) can run them — glob + `import(file://…)` fails
 * inside the bundler with MODULE_NOT_FOUND.
 */
export const WA_MIGRATIONS: WaMigration[] = [
  { name: "0001-wa-core.ts", up: m0001.up, down: m0001.down },
  { name: "0002-deal-assignee.ts", up: m0002.up, down: m0002.down },
  {
    name: "0003-contact-phone-normalized.ts",
    up: m0003.up,
    down: m0003.down,
  },
];
