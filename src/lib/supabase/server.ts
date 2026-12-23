import {
  createDbClient,
  type DbClient,
} from "@/lib/db/query-client";
import { getSessionUser } from "@/lib/auth/session-user";

export type ServerSupabaseClient = DbClient & {
  auth: {
    getUser(): Promise<{
      data: { user: { id: string; email: string | null } | null };
      error: null;
    }>;
    getSession(): Promise<{
      data: { session: { user: { id: string; email: string | null } } | null };
      error: null;
    }>;
    exchangeCodeForSession(): Promise<{ error: { message: string } }>;
    verifyOtp(): Promise<{ error: { message: string } }>;
  };
};

/**
 * Request-scoped DB client. When a JWT session is present, RPCs like
 * `redeem_invitation` receive `options.userId` (replacing Supabase
 * `auth.uid()`). Anonymous callers (e.g. invitation peek) get an
 * unscoped client.
 */
export async function createClient(): Promise<ServerSupabaseClient> {
  let sessionUser: { id: number; email: string | null } | null = null;
  try {
    const user = await getSessionUser();
    sessionUser = { id: user.id, email: user.email };
  } catch {
    sessionUser = null;
  }

  const db = createDbClient(
    sessionUser ? { userId: sessionUser.id } : {},
  );

  const auth = {
    async getUser() {
      if (!sessionUser) {
        // Re-check in case the caller only needs auth after cookies settled.
        try {
          const user = await getSessionUser();
          return {
            data: { user: { id: String(user.id), email: user.email } },
            error: null,
          };
        } catch {
          return { data: { user: null }, error: null };
        }
      }
      return {
        data: {
          user: { id: String(sessionUser.id), email: sessionUser.email },
        },
        error: null,
      };
    },
    async getSession() {
      const { data } = await auth.getUser();
      return {
        data: { session: data.user ? { user: data.user } : null },
        error: null,
      };
    },
    async exchangeCodeForSession() {
      return {
        error: { message: "Supabase OAuth removed. Use /api/auth/sign-in." },
      };
    },
    async verifyOtp() {
      return {
        error: { message: "Supabase OTP removed. Use /api/auth routes." },
      };
    },
  };

  return Object.assign(db, { auth });
}
