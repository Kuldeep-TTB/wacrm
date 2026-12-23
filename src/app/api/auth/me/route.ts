import { NextResponse } from "next/server";

import { WaAccount, WaProfile } from "@/db";
import { ensureDbReady } from "@/db/ready";
import { getSessionUser } from "@/lib/auth/session-user";
import { ensureWaProfile } from "@/lib/auth/ensure-profile";
import { toErrorResponse } from "@/lib/auth/errors";
import { isAccountRole } from "@/lib/auth/roles";
import { DEFAULT_CURRENCY } from "@/lib/currency";

export async function GET() {
  try {
    await ensureDbReady();
    const user = await getSessionUser();
    let profile = await WaProfile.findOne({ where: { user_id: user.id } });
    if (!profile) {
      profile = await ensureWaProfile(user);
    }

    const account = profile.account_id
      ? await WaAccount.findByPk(profile.account_id)
      : null;

    const accountRole = isAccountRole(profile.account_role)
      ? profile.account_role
      : null;

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
      },
      profile: {
        id: profile.id,
        full_name: profile.full_name,
        email: profile.email,
        avatar_url: profile.avatar_url,
        role: profile.role,
        beta_features: profile.beta_features ?? [],
        account_id: profile.account_id,
        account_role: accountRole,
      },
      account: account
        ? {
            id: account.id,
            name: account.name,
            default_currency: account.default_currency ?? DEFAULT_CURRENCY,
          }
        : null,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
