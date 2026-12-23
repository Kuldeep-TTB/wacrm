import { headers } from "next/headers";

import { User } from "@/db";
import { ensureDbReady } from "@/db/ready";
import { verifyAuthToken } from "./token";
import { UnauthorizedError } from "./errors";

export type AuthUser = {
  id: number;
  name: string;
  email: string | null;
  username: string;
};

function extractBearer(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

/**
 * Resolve the authenticated TinyTyke user from Authorization: Bearer
 * or the wacrm_token cookie. Throws UnauthorizedError on failure.
 */
export async function getSessionUser(): Promise<AuthUser> {
  await ensureDbReady();

  const h = await headers();
  const bearer = extractBearer(h.get("authorization"));
  const cookieHeader = h.get("cookie") ?? "";
  const cookieMatch = cookieHeader.match(/(?:^|;\s*)wacrm_token=([^;]+)/);
  const cookieToken = cookieMatch?.[1]
    ? decodeURIComponent(cookieMatch[1])
    : null;
  const token = bearer || cookieToken;
  if (!token) throw new UnauthorizedError();

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    throw new UnauthorizedError();
  }

  const user = await User.findOne({
    where: { id: payload.id, token_hash: payload.token_hash },
    attributes: ["id", "name", "email", "username"],
  });
  if (!user) throw new UnauthorizedError();

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username,
  };
}

/** Lighter helper used by some WhatsApp routes — returns null instead of throw. */
export async function getSessionUserOrNull(): Promise<AuthUser | null> {
  try {
    return await getSessionUser();
  } catch {
    return null;
  }
}
