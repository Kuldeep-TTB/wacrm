/** Client-side JWT storage. Mirrors TinyTyke Bearer auth. */

const TOKEN_KEY = "wacrm_auth_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  // Also mirror into a cookie so middleware can gate page routes.
  document.cookie = `wacrm_token=${encodeURIComponent(token)}; path=/; SameSite=Lax; max-age=${60 * 60 * 12}`;
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  document.cookie = "wacrm_token=; path=/; Max-Age=0; SameSite=Lax";
}

export function authHeaders(token?: string | null): HeadersInit {
  const t = token ?? getStoredToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}
