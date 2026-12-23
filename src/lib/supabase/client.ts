"use client";

import { authHeaders, getStoredToken } from "@/lib/auth/token-storage";
import type { ProxiedStep } from "@/lib/db/query-client";

type DbError = { message: string; code?: string; details?: string; hint?: string };

type DbResult<T> = { data: T; error: DbError | null; count?: number | null };

interface SelectOptions {
  count?: "exact" | "planned" | "estimated";
  head?: boolean;
}

interface DeleteOptions {
  count?: "exact";
}

interface UpsertOptions {
  onConflict?: string;
  ignoreDuplicates?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
class ProxyQueryBuilder<T = any> {
  private readonly table: string;
  private steps: ProxiedStep[] = [];

  constructor(table: string) {
    this.table = table;
  }

  select(columns?: string, options?: SelectOptions): this {
    this.steps.push({ op: "select", columns, options });
    return this;
  }

  insert(row: Record<string, unknown> | Record<string, unknown>[]): this {
    this.steps.push({
      op: "insert",
      rows: Array.isArray(row) ? row : [row],
    });
    return this;
  }

  update(patch: Record<string, unknown>): this {
    this.steps.push({ op: "update", patch });
    return this;
  }

  upsert(
    row: Record<string, unknown> | Record<string, unknown>[],
    options?: UpsertOptions,
  ): this {
    this.steps.push({
      op: "upsert",
      rows: Array.isArray(row) ? row : [row],
      options,
    });
    return this;
  }

  delete(options?: DeleteOptions): this {
    this.steps.push({ op: "delete", options });
    return this;
  }

  eq(column: string, value: unknown): this {
    this.steps.push({ op: "eq", column, value });
    return this;
  }

  neq(column: string, value: unknown): this {
    this.steps.push({ op: "neq", column, value });
    return this;
  }

  gt(column: string, value: unknown): this {
    this.steps.push({ op: "gt", column, value });
    return this;
  }

  gte(column: string, value: unknown): this {
    this.steps.push({ op: "gte", column, value });
    return this;
  }

  lt(column: string, value: unknown): this {
    this.steps.push({ op: "lt", column, value });
    return this;
  }

  lte(column: string, value: unknown): this {
    this.steps.push({ op: "lte", column, value });
    return this;
  }

  like(column: string, value: string): this {
    this.steps.push({ op: "like", column, value });
    return this;
  }

  ilike(column: string, value: string): this {
    this.steps.push({ op: "ilike", column, value });
    return this;
  }

  is(column: string, value: null): this {
    this.steps.push({ op: "is", column, value });
    return this;
  }

  in(column: string, values: unknown[]): this {
    this.steps.push({ op: "in", column, values });
    return this;
  }

  contains(column: string, value: unknown): this {
    this.steps.push({ op: "contains", column, value });
    return this;
  }

  filter(column: string, operator: string, value: unknown): this {
    this.steps.push({ op: "filter", column, operator, value });
    return this;
  }

  or(expression: string): this {
    this.steps.push({ op: "or", expression });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.steps.push({
      op: "order",
      column,
      ascending: options?.ascending,
    });
    return this;
  }

  limit(n: number): this {
    this.steps.push({ op: "limit", n });
    return this;
  }

  range(from: number, to: number): this {
    this.steps.push({ op: "range", from, to });
    return this;
  }

  single(): Promise<DbResult<T>> {
    this.steps.push({ op: "single" });
    return this.execute();
  }

  maybeSingle(): Promise<DbResult<T | null>> {
    this.steps.push({ op: "maybeSingle" });
    return this.execute();
  }

  then<TResult1 = DbResult<T[]>, TResult2 = never>(
    onfulfilled?:
      | ((value: DbResult<T[]>) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.executeList().then(onfulfilled, onrejected);
  }

  private async execute(): Promise<DbResult<T>> {
    return (await this.post({ table: this.table, steps: this.steps })) as DbResult<T>;
  }

  private async executeList(): Promise<DbResult<T[]>> {
    const res = await this.post({ table: this.table, steps: this.steps });
    if (res.data == null) {
      return { ...res, data: [] as T[] };
    }
    if (Array.isArray(res.data)) {
      return res as DbResult<T[]>;
    }
    return { ...res, data: [res.data as T] };
  }

  private async post(payload: unknown): Promise<DbResult<unknown>> {
    const res = await fetch("/api/db/proxy", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok && res.status !== 400) {
      const text = await res.text();
      try {
        const parsed = JSON.parse(text) as {
          error?: string | { message?: string };
        };
        const msg =
          typeof parsed.error === "string"
            ? parsed.error
            : parsed.error?.message;
        if (msg) return { data: null, error: { message: msg } };
      } catch {
        // not JSON — fall through
      }
      return {
        data: null,
        error: { message: text || `Proxy request failed (${res.status})` },
      };
    }
    const body = (await res.json()) as {
      data?: unknown;
      error?: string | DbError | null;
      count?: number | null;
    };
    if (typeof body.error === "string") {
      return { data: body.data ?? null, error: { message: body.error }, count: body.count };
    }
    return body as DbResult<unknown>;
  }
}

type AuthUser = { id: string; email?: string | null };

let cachedMe: { user: AuthUser } | null = null;

async function fetchAuthUser(): Promise<AuthUser | null> {
  const token = getStoredToken();
  if (!token) return null;
  if (cachedMe?.user) return cachedMe.user;

  const res = await fetch("/api/auth/me", { headers: authHeaders(token) });
  if (!res.ok) {
    cachedMe = null;
    return null;
  }
  const data = (await res.json()) as {
    user: { id: number; email: string | null };
  };
  const user: AuthUser = {
    id: String(data.user.id),
    email: data.user.email,
  };
  cachedMe = { user };
  return user;
}

function noopChannel() {
  const ch = {
    on(
      _type: string,
      _filter: unknown,
      _callback?: unknown,
    ) {
      return ch;
    },
    subscribe(callback?: (status: string) => void) {
      callback?.("SUBSCRIBED");
      return ch;
    },
  };
  return ch;
}

let browserClient: ReturnType<typeof buildBrowserClient> | null = null;

function buildBrowserClient() {
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    from<T = any>(table: string) {
      return new ProxyQueryBuilder<T>(table);
    },
    async rpc(fn: string, args?: Record<string, unknown>) {
      const res = await fetch("/api/db/proxy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ rpc: { fn, args } }),
      });
      return (await res.json()) as DbResult<unknown>;
    },
    channel(_name: string) {
      return noopChannel();
    },
    removeChannel(_channel: unknown) {
      /* realtime not ported yet */
    },
    auth: {
      async getSession() {
        const user = await fetchAuthUser();
        return {
          data: {
            session: user ? { user } : null,
          },
          error: null,
        };
      },
      async getUser() {
        const user = await fetchAuthUser();
        return { data: { user }, error: null };
      },
      async signOut(_options?: { scope?: string }) {
        cachedMe = null;
        await fetch("/api/auth/sign-out", {
          method: "POST",
          headers: authHeaders(),
        });
        return { error: null };
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async signUp(..._args: any[]) {
        throw new Error("Browser Supabase auth removed. Use /api/auth routes.");
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async signInWithPassword(..._args: any[]) {
        throw new Error("Browser Supabase auth removed. Use /api/auth/sign-in.");
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async updateUser(..._args: any[]) {
        throw new Error("Browser Supabase auth removed. Use account settings APIs.");
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async resetPasswordForEmail(..._args: any[]) {
        throw new Error("Browser Supabase auth removed. Use /api/auth routes.");
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async exchangeCodeForSession(..._args: any[]) {
        throw new Error("Browser Supabase auth removed.");
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async verifyOtp(..._args: any[]) {
        throw new Error("Browser Supabase auth removed.");
      },
    },
  };
}

/** Stable browser client — a fresh object every call broke effect deps. */
export function createClient() {
  if (!browserClient) browserClient = buildBrowserClient();
  return browserClient;
}