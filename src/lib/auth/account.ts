// Server-side account context for API routes (MySQL / Sequelize).

import { WaAccount, WaProfile } from "@/db";
import { ensureDbReady } from "@/db/ready";
import { createDbClient, type DbClient } from "@/lib/db/query-client";
import { hasMinRole, isAccountRole, type AccountRole } from "./roles";
import { getSessionUser, type AuthUser } from "./session-user";
import { ensureWaProfile } from "./ensure-profile";
import {
  ForbiddenError,
  UnauthorizedError,
  toErrorResponse,
} from "./errors";
import { getT } from "@/lib/i18n/translate";

export {
  ForbiddenError,
  UnauthorizedError,
  toErrorResponse,
} from "./errors";

const t = getT("LibErrors.auth");

export interface AccountContext {
  user: AuthUser;
  /** TinyTyke users.id */
  userId: number;
  accountId: string;
  role: AccountRole;
  account: { id: string; name: string; default_currency?: string };
  /** Sequelize-backed Supabase-compatible client (scope queries by accountId). */
  supabase: DbClient;
}

export async function getCurrentAccount(): Promise<AccountContext> {
  await ensureDbReady();
  const user = await getSessionUser();

  let profile = await WaProfile.findOne({ where: { user_id: user.id } });
  if (!profile) {
    profile = await ensureWaProfile(user);
  }

  if (!profile.account_id || !profile.account_role) {
    throw new ForbiddenError(t("notLinked"));
  }
  if (!isAccountRole(profile.account_role)) {
    throw new ForbiddenError(`Unknown account role: ${profile.account_role}`);
  }

  const account = await WaAccount.findByPk(profile.account_id);
  if (!account) {
    throw new ForbiddenError(t("notLinked"));
  }

  return {
    user,
    userId: user.id,
    accountId: account.id,
    role: profile.account_role,
    account: {
      id: account.id,
      name: account.name,
      default_currency: account.default_currency,
    },
    supabase: createDbClient({
      userId: user.id,
      accountId: account.id,
    }),
  };
}

export async function requireRole(min: AccountRole): Promise<AccountContext> {
  const ctx = await getCurrentAccount();
  if (!hasMinRole(ctx.role, min)) {
    throw new ForbiddenError(
      t("requiresRole", { min: t(`roleNames.${min}`) }),
    );
  }
  return ctx;
}
