import { randomUUID } from "crypto";

import { User, WaAccount, WaProfile } from "@/db";

/**
 * Ensure a TinyTyke `users` row has a wa_profiles + personal wa_accounts
 * membership (port of Supabase handle_new_user).
 */
export async function ensureWaProfile(user: {
  id: number;
  name: string;
  email: string | null;
  username: string;
}): Promise<WaProfile> {
  const existing = await WaProfile.findOne({ where: { user_id: user.id } });
  if (existing) return existing;

  const accountId = randomUUID();
  const profileId = randomUUID();
  const displayName = user.name || user.username;
  const email = user.email || `${user.username}@local`;

  await WaAccount.create({
    id: accountId,
    name: `${displayName}'s workspace`,
    owner_user_id: user.id,
  });

  return WaProfile.create({
    id: profileId,
    user_id: user.id,
    full_name: displayName,
    email,
    account_id: accountId,
    account_role: "owner",
  });
}
