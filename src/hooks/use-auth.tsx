"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { DEFAULT_CURRENCY } from "@/lib/currency";
import {
  canEditSettings as canEditSettingsFor,
  canManageMembers as canManageMembersFor,
  canSendMessages as canSendMessagesFor,
  isAccountRole,
  type AccountRole,
} from "@/lib/auth/roles";
import {
  authHeaders,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "@/lib/auth/token-storage";

export interface AuthUser {
  id: number;
  name: string;
  email: string | null;
  username: string;
  created_at?: string;
}

interface Profile {
  id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
  role: string | null;
  beta_features: string[];
  account_id: string | null;
  account_role: AccountRole | null;
}

interface AccountSummary {
  id: string;
  name: string;
  default_currency: string;
}

export type AccountStatus = "loading" | "ready" | "unlinked" | "error";

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  accountStatus: AccountStatus;
  accountStatusDetail: string | null;
  accountId: string | null;
  accountRole: AccountRole | null;
  account: AccountSummary | null;
  defaultCurrency: string;
  isOwner: boolean;
  isAdmin: boolean;
  isAgent: boolean;
  isViewer: boolean;
  canManageMembers: boolean;
  canEditSettings: boolean;
  canSendMessages: boolean;
  /** Bearer token for API calls (null when signed out). */
  token: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PROFILE_FETCH_ATTEMPTS = 2;
const PROFILE_FETCH_RETRY_MS = 1500;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusDetail, setStatusDetail] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const lastFetchedUserIdRef = useRef<number | null>(null);

  const fetchMe = useCallback(async (authToken: string) => {
    setProfileLoading(true);
    setStatusDetail(null);
    try {
      let data: {
        user: AuthUser;
        profile: Profile & { account_role: string | null };
        account: AccountSummary | null;
      } | null = null;

      for (let attempt = 1; ; attempt++) {
        const res = await fetch("/api/auth/me", {
          headers: authHeaders(authToken),
        });
        if (res.status === 401) {
          clearStoredToken();
          setToken(null);
          setUser(null);
          setProfile(null);
          setAccount(null);
          lastFetchedUserIdRef.current = null;
          setStatusDetail("session expired");
          return;
        }
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          console.error("[AuthProvider] /api/auth/me error:", body);
          if (attempt < PROFILE_FETCH_ATTEMPTS) {
            await sleep(PROFILE_FETCH_RETRY_MS);
            continue;
          }
          setStatusDetail(body.error ?? `HTTP ${res.status}`);
          return;
        }
        data = await res.json();
        break;
      }

      if (!data) return;

      lastFetchedUserIdRef.current = data.user.id;
      setUser(data.user);
      const accountRole = isAccountRole(data.profile.account_role)
        ? data.profile.account_role
        : null;
      setProfile({
        ...data.profile,
        beta_features: data.profile.beta_features ?? [],
        account_role: accountRole,
      });
      setAccount(
        data.account
          ? {
              ...data.account,
              default_currency:
                data.account.default_currency ?? DEFAULT_CURRENCY,
            }
          : null,
      );
      if (!data.profile.account_id || !accountRole) {
        setStatusDetail(
          `profile ${data.profile.id} has no ${!data.profile.account_id ? "account_id" : "account_role"}`,
        );
      }
    } catch (err) {
      console.error("[AuthProvider] fetchMe exception:", err);
      lastFetchedUserIdRef.current = null;
      setStatusDetail(err instanceof Error ? err.message : "unknown error");
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const stored = getStoredToken();
    if (!stored) {
      setLoading(false);
      setProfileLoading(false);
      return;
    }
    setToken(stored);
    fetchMe(stored).finally(() => setLoading(false));
  }, [fetchMe]);

  const signOut = useCallback(async () => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setProfile(null);
    setAccount(null);
    lastFetchedUserIdRef.current = null;
    await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => {});
  }, []);

  const refreshProfile = useCallback(async () => {
    const t = getStoredToken();
    if (!t) return;
    await fetchMe(t);
  }, [fetchMe]);

  const accountRole = profile?.account_role ?? null;
  const accountStatus: AccountStatus = loading
    ? "loading"
    : !user
      ? "loading"
      : profileLoading
        ? "loading"
        : statusDetail && !profile?.account_id
          ? statusDetail.includes("no profiles")
            ? "unlinked"
            : "error"
          : profile?.account_id && accountRole
            ? "ready"
            : statusDetail
              ? "error"
              : "unlinked";

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      profileLoading,
      signOut,
      refreshProfile,
      accountStatus,
      accountStatusDetail: statusDetail,
      accountId: profile?.account_id ?? null,
      accountRole,
      account,
      defaultCurrency: account?.default_currency ?? DEFAULT_CURRENCY,
      isOwner: accountRole === "owner",
      isAdmin: accountRole === "admin",
      isAgent: accountRole === "agent",
      isViewer: accountRole === "viewer",
      canManageMembers: canManageMembersFor(accountRole ?? "viewer"),
      canEditSettings: canEditSettingsFor(accountRole ?? "viewer"),
      canSendMessages: canSendMessagesFor(accountRole ?? "viewer"),
      token,
    }),
    [
      user,
      profile,
      loading,
      profileLoading,
      signOut,
      refreshProfile,
      accountStatus,
      statusDetail,
      accountRole,
      account,
      token,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

/** Persist token after login and navigate. Exported for the login page. */
export function persistLoginToken(token: string) {
  setStoredToken(token);
}
