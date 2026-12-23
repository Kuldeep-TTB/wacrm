import { NextResponse } from "next/server";

import { getCurrentAccount, toErrorResponse } from "@/lib/auth/account";
import { TABLE_MAP } from "@/lib/db/table-map";
import {
  createDbClient,
  runProxiedQuery,
  type ProxiedStep,
} from "@/lib/db/query-client";

const ALLOWED_TABLES = new Set(Object.keys(TABLE_MAP));

/** Tables that must be scoped to the caller's account via `account_id`. */
const ACCOUNT_ID_SCOPED = new Set([
  "profiles",
  "account_invitations",
  "member_presence",
  "contacts",
  "tags",
  "custom_fields",
  "contact_notes",
  "conversations",
  "quick_replies",
  "whatsapp_config",
  "message_templates",
  "pipelines",
  "deals",
  "broadcasts",
  "automations",
  "automation_logs",
  "automation_pending_executions",
  "flows",
  "flow_runs",
  "api_keys",
  "notifications",
  "webhook_endpoints",
  "ai_configs",
  "ai_knowledge_documents",
  "ai_knowledge_chunks",
  "ai_usage_log",
  "pending_message_statuses",
]);

const ACCOUNT_SELF_SCOPED = new Set(["accounts"]);

const BLOCKED_USER_COLUMNS = new Set(["password", "token_hash"]);

function sanitizeSelectSteps(
  table: string,
  steps: ProxiedStep[],
): ProxiedStep[] {
  if (table !== "users") return steps;
  return steps.map((step) => {
    if (step.op !== "select" || !step.columns) return step;
    const cols = step.columns
      .split(",")
      .map((c) => c.trim())
      .filter((c) => c && !BLOCKED_USER_COLUMNS.has(c));
    return { ...step, columns: cols.length > 0 ? cols.join(",") : "id" };
  });
}

function enforceAccountScope(
  table: string,
  accountId: string,
  steps: ProxiedStep[],
): ProxiedStep[] {
  const scoped = [...steps];
  const mutation = scoped.find(
    (s) => s.op === "insert" || s.op === "upsert" || s.op === "update",
  );

  if (mutation && ACCOUNT_ID_SCOPED.has(table)) {
    if (mutation.op === "insert" || mutation.op === "upsert") {
      mutation.rows = mutation.rows.map((row) => ({
        ...row,
        account_id: accountId,
      }));
    } else if (mutation.op === "update") {
      scoped.unshift({ op: "eq", column: "account_id", value: accountId });
    }
  }

  if (ACCOUNT_ID_SCOPED.has(table)) {
    const hasAccountFilter = scoped.some(
      (s) => s.op === "eq" && s.column === "account_id",
    );
    if (!hasAccountFilter && mutation?.op !== "insert" && mutation?.op !== "upsert") {
      scoped.unshift({ op: "eq", column: "account_id", value: accountId });
    }
  }
  if (ACCOUNT_SELF_SCOPED.has(table)) {
    const hasIdFilter = scoped.some((s) => s.op === "eq" && s.column === "id");
    if (!hasIdFilter) {
      scoped.unshift({ op: "eq", column: "id", value: accountId });
    }
  }
  return scoped;
}

export async function POST(request: Request) {
  try {
    const ctx = await getCurrentAccount();
    const body = (await request.json()) as {
      table?: string;
      steps?: ProxiedStep[];
      rpc?: { fn: string; args?: Record<string, unknown> };
    };

    if (body.rpc) {
      const client = createDbClient({
        userId: ctx.userId,
        accountId: ctx.accountId,
      });
      const result = await client.rpc(body.rpc.fn, body.rpc.args);
      return NextResponse.json(result);
    }

    const table = body.table;
    const steps = body.steps;
    if (!table || !steps || !ALLOWED_TABLES.has(table)) {
      return NextResponse.json(
        { data: null, error: { message: "Table not allowed" } },
        { status: 400 },
      );
    }

    if (table === "users") {
      return NextResponse.json(
        { data: null, error: { message: "Table not allowed" } },
        { status: 403 },
      );
    }

    let safeSteps = sanitizeSelectSteps(table, steps);
    safeSteps = enforceAccountScope(table, ctx.accountId, safeSteps);

    const result = await runProxiedQuery({
      table,
      clientOptions: { userId: ctx.userId, accountId: ctx.accountId },
      steps: safeSteps,
    });

    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}