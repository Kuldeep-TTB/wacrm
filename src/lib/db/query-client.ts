import { randomUUID } from "node:crypto";

import Sequelize, {
  Op,
  type Includeable,
  type Model,
  type ModelStatic,
  type OrderItem,
  type WhereOptions,
} from "sequelize";

import { ensureDbReady } from "@/db/ready";
import WaConversation from "@/db/models/WaConversation";
import WaMemberPresence from "@/db/models/WaMemberPresence";
import {
  emitWaChange,
  type WaChangeEventType,
} from "@/lib/realtime/emit";

import { withPhoneNormalized } from "@/lib/contacts/phone-normalized";

import { dispatchRpc, RpcError } from "./rpcs";
import { resolveModel, tryResolveModel } from "./table-map";

const PORTED_RPCS = new Set([
  "touch_presence",
  "peek_invitation",
  "redeem_invitation",
  "leave_account",
  "set_member_role",
  "remove_account_member",
  "transfer_account_ownership",
  "increment_automation_execution_count",
  "increment_flow_execution_count",
  "match_ai_knowledge_fts",
  "match_ai_knowledge_semantic",
  "broadcast_delivery_in_flight",
  "record_webhook_failure",
  "bump_conversation_on_inbound",
  "claim_ai_reply_slot",
  "create_broadcast_with_recipients",
  "acquire_broadcast_delivery_lease",
  "renew_broadcast_delivery_lease",
  "dashboard_overview",
  "filter_contacts_by_tags",
  "search_conversations_by_message",
  "replace_flow_graph",
  "list_timed_out_flow_runs",
]);

const REALTIME_TABLES = new Set([
  "messages",
  "conversations",
  "message_reactions",
  "notifications",
  "member_presence",
]);

export interface DbError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}

export type DbResult<T> = {
  data: T;
  error: DbError | null;
  count?: number | null;
};

export interface DbClientOptions {
  userId?: number;
  accountId?: string;
}

type TerminalMode = "many" | "single" | "maybeSingle";

type MutationOp = "select" | "insert" | "update" | "delete" | "upsert";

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

function toDbError(err: unknown): DbError {
  if (err && typeof err === "object" && "message" in err) {
    const e = err as { message: string; name?: string; parent?: { code?: string } };
    return {
      message: e.message,
      code: e.parent?.code ?? e.name,
    };
  }
  return { message: String(err) };
}

function postgrestError(
  message: string,
  code = "PGRST116",
  details?: string,
): DbError {
  return { message, code, details };
}

function plainRow<M extends Model>(row: M): Record<string, unknown> {
  return row.get({ plain: true }) as Record<string, unknown>;
}

function serializeValue(v: unknown): unknown {
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(serializeValue);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      out[k] = serializeValue(val);
    }
    return out;
  }
  return v;
}

/** One PostgREST-style embed: `alias:resource!inner(cols, nested(...))`. */
interface ParsedEmbed {
  /** Result key (alias if given, else resource name). */
  key: string;
  resource: string;
  inner: boolean;
  attributes?: string[];
  embeds: ParsedEmbed[];
}

interface ParsedSelect {
  /** `undefined` = all parent columns (`*` or embed-only selects). */
  attributes?: string[];
  embeds: ParsedEmbed[];
}

function parseEmbed(token: string): ParsedEmbed {
  const open = token.indexOf("(");
  if (open < 0 || !token.endsWith(")")) {
    throw new Error(`Invalid embed select: ${token}`);
  }
  const head = token.slice(0, open).trim();
  const inner = token.slice(open + 1, -1);
  const colon = head.indexOf(":");
  const alias = colon >= 0 ? head.slice(0, colon).trim() : "";
  const resourcePart = (colon >= 0 ? head.slice(colon + 1) : head).trim();
  const bangParts = resourcePart.split("!").map((p) => p.trim()).filter(Boolean);
  const resource = bangParts[0] ?? resourcePart;
  const innerHint = bangParts.slice(1).some((p) => p.toLowerCase() === "inner");
  const nested = parseSelect(inner);
  return {
    key: alias || resource,
    resource,
    inner: innerHint,
    attributes: nested.attributes,
    embeds: nested.embeds,
  };
}

function parseSelect(columns?: string): ParsedSelect {
  if (!columns || columns.trim() === "" || columns.trim() === "*") {
    return { attributes: undefined, embeds: [] };
  }
  const tokens = splitTopLevel(columns, ",");
  const attrs: string[] = [];
  const embeds: ParsedEmbed[] = [];
  let star = false;
  for (const raw of tokens) {
    const token = raw.trim();
    if (!token) continue;
    if (token === "*") {
      star = true;
      continue;
    }
    if (token.includes("(")) {
      embeds.push(parseEmbed(token));
      continue;
    }
    attrs.push(token.includes(":") ? token.split(":")[0]!.trim() : token);
  }
  if (star || (attrs.length === 0 && embeds.length > 0)) {
    return {
      attributes: attrs.length > 0 ? attrs : undefined,
      embeds,
    };
  }
  return { attributes: attrs.length > 0 ? attrs : undefined, embeds };
}

/** @deprecated thin wrapper — prefer {@link parseSelect} */
function parseSelectColumns(columns?: string): string[] | undefined {
  return parseSelect(columns).attributes;
}

function findAssociation(
  model: ModelStatic<Model>,
  embed: ParsedEmbed,
): { as: string; target: ModelStatic<Model> } {
  const byKey = model.associations[embed.key];
  if (byKey) {
    return { as: byKey.as, target: byKey.target as ModelStatic<Model> };
  }
  const byResource = model.associations[embed.resource];
  if (byResource) {
    return { as: byResource.as, target: byResource.target as ModelStatic<Model> };
  }

  const target =
    tryResolveModel(embed.resource) ??
    (embed.resource.endsWith("s")
      ? tryResolveModel(embed.resource.slice(0, -1))
      : null);

  if (target) {
    const matches = Object.values(model.associations).filter(
      (a) => a.target === target,
    );
    if (matches.length === 1) {
      const only = matches[0]!;
      return { as: only.as, target: only.target as ModelStatic<Model> };
    }
    const byAs = matches.find((a) => a.as === embed.key || a.as === embed.resource);
    if (byAs) {
      return { as: byAs.as, target: byAs.target as ModelStatic<Model> };
    }
  }

  throw new Error(
    `No association for embed "${embed.key}:${embed.resource}" on ${model.name}`,
  );
}

function buildSequelizeIncludes(
  model: ModelStatic<Model>,
  embeds: ParsedEmbed[],
  nestedWheres: Map<string, WhereOptions[]> = new Map(),
): Includeable[] {
  return embeds.map((embed) => {
    const assoc = findAssociation(model, embed);
    const as = String(assoc.as);
    const extra = nestedWheres.get(as);
    return {
      model: assoc.target,
      as: assoc.as,
      attributes: embed.attributes,
      required: embed.inner || Boolean(extra?.length),
      where:
        extra && extra.length > 0
          ? extra.length === 1
            ? extra[0]
            : { [Op.and]: extra }
          : undefined,
      include: buildSequelizeIncludes(assoc.target, embed.embeds),
    };
  });
}

/**
 * PostgREST `.eq('conversations.account_id', id)` filters the embedded
 * relation. Sequelize needs that on `include.where` (and `required`),
 * not as a literal column on the parent table.
 */
function peelAssociationFilter(
  clause: WhereOptions,
): { assoc: string; column: string; value: unknown } | null {
  if (!clause || typeof clause !== "object" || Array.isArray(clause)) {
    return null;
  }
  const keys = Object.keys(clause);
  if (keys.length !== 1) return null;
  const key = keys[0]!;
  const dot = key.indexOf(".");
  if (dot <= 0 || key.indexOf(".", dot + 1) !== -1) return null;
  const assoc = key.slice(0, dot);
  const column = key.slice(dot + 1);
  if (!assoc || !column) return null;
  return {
    assoc,
    column,
    value: (clause as Record<string, unknown>)[key],
  };
}

/**
 * Sequelize nests under association `as`; PostgREST uses alias/resource.
 * Remap keys so clients keep receiving the Supabase-shaped payload.
 */
function remapEmbedKeys(
  row: Record<string, unknown>,
  model: ModelStatic<Model>,
  embeds: ParsedEmbed[],
): Record<string, unknown> {
  if (embeds.length === 0) return row;
  const out: Record<string, unknown> = { ...row };
  for (const embed of embeds) {
    const assoc = findAssociation(model, embed);
    const raw = out[assoc.as];
    if (assoc.as !== embed.key) {
      delete out[assoc.as];
    }
    if (raw == null) {
      out[embed.key] = raw;
      continue;
    }
    if (Array.isArray(raw)) {
      out[embed.key] = raw.map((item) =>
        item && typeof item === "object"
          ? remapEmbedKeys(
              item as Record<string, unknown>,
              assoc.target,
              embed.embeds,
            )
          : item,
      );
    } else if (typeof raw === "object") {
      out[embed.key] = remapEmbedKeys(
        raw as Record<string, unknown>,
        assoc.target,
        embed.embeds,
      );
    } else {
      out[embed.key] = raw;
    }
  }
  return out;
}

function wildcardToLike(pattern: string): string {
  return pattern.replace(/\*/g, "%");
}

function parseFilterAtom(atom: string): WhereOptions {
  const trimmed = atom.trim();
  if (trimmed.startsWith("and(") && trimmed.endsWith(")")) {
    const inner = trimmed.slice(4, -1);
    const parts = splitTopLevel(inner, ",");
    const clauses = parts.map(parseFilterAtom);
    return { [Op.and]: clauses };
  }
  if (trimmed.startsWith("or(") && trimmed.endsWith(")")) {
    const inner = trimmed.slice(3, -1);
    const parts = splitTopLevel(inner, ",");
    const clauses = parts.map(parseFilterAtom);
    return { [Op.or]: clauses };
  }

  const isMatch = /^(.+)\.is\.(null|true|false)$/i.exec(trimmed);
  if (isMatch) {
    const col = isMatch[1]!;
    const val = isMatch[2]!.toLowerCase();
    if (val === "null") return { [col]: { [Op.is]: null } };
    if (val === "true") return { [col]: true };
    if (val === "false") return { [col]: false };
  }

  const inMatch = /^(.+)\.in\.\((.*)\)$/i.exec(trimmed);
  if (inMatch) {
    const col = inMatch[1]!;
    const raw = inMatch[2]!;
    const vals = splitTopLevel(raw, ",").map((v) => unquote(v.trim()));
    return { [col]: { [Op.in]: vals } };
  }

  const opMatch = /^(.+)\.(eq|neq|gt|gte|lt|lte|like|ilike|cs)\.(.+)$/i.exec(
    trimmed,
  );
  if (!opMatch) {
    throw new Error(`Invalid filter atom: ${trimmed}`);
  }
  const col = opMatch[1]!;
  const op = opMatch[2]!.toLowerCase();
  let rawVal = opMatch[3]!;
  rawVal = unquote(rawVal);

  switch (op) {
    case "eq":
      return { [col]: rawVal };
    case "neq":
      return { [col]: { [Op.ne]: rawVal } };
    case "gt":
      return { [col]: { [Op.gt]: rawVal } };
    case "gte":
      return { [col]: { [Op.gte]: rawVal } };
    case "lt":
      return { [col]: { [Op.lt]: rawVal } };
    case "lte":
      return { [col]: { [Op.lte]: rawVal } };
    case "like":
      return { [col]: { [Op.like]: wildcardToLike(rawVal) } };
    case "ilike":
      return {
        [Op.and]: [
          sequelizeWhereIlike(col, wildcardToLike(rawVal)),
        ],
      };
    case "cs":
      return jsonContains(col, rawVal);
    default:
      throw new Error(`Unsupported operator: ${op}`);
  }
}

function sequelizeWhereIlike(col: string, pattern: string): WhereOptions {
  return Sequelize.where(
    Sequelize.fn("LOWER", Sequelize.col(col)),
    Op.like,
    pattern.toLowerCase(),
  );
}

function jsonContains(col: string, value: string): WhereOptions {
  const needle = JSON.stringify(value);
  return Sequelize.where(
    Sequelize.fn(
      "JSON_CONTAINS",
      Sequelize.col(col),
      Sequelize.literal(needle),
    ),
    1,
  );
}

/**
 * PostgREST `.filter('payload->>meta_message_id', 'eq', value)` style.
 * Supports `col->>key` / `col->key` JSON accessors for MySQL JSON columns.
 */
function filterColumnExpr(column: string): unknown {
  const arrow = column.match(/^([a-zA-Z_][\w]*)->>?(.+)$/);
  if (!arrow) return column;
  const [, jsonCol, pathRaw] = arrow;
  const path = pathRaw!.startsWith("$.")
    ? pathRaw!
    : `$.${pathRaw!.replace(/^\$\.?/, "")}`;
  return Sequelize.fn(
    "JSON_UNQUOTE",
    Sequelize.fn("JSON_EXTRACT", Sequelize.col(jsonCol!), path),
  );
}

function applyFilterOp(
  column: string,
  operator: string,
  value: unknown,
): WhereOptions {
  const expr = filterColumnExpr(column);
  const op = operator.toLowerCase();
  const isJsonExpr = typeof expr !== "string";
  const left = expr as ReturnType<typeof Sequelize.fn>;

  const compare = (sqlOp: string) => {
    if (isJsonExpr) {
      return Sequelize.where(left, sqlOp, value as never);
    }
    const map: Record<string, symbol> = {
      "=": Op.eq,
      "!=": Op.ne,
      ">": Op.gt,
      ">=": Op.gte,
      "<": Op.lt,
      "<=": Op.lte,
      LIKE: Op.like,
      IN: Op.in,
    };
    const sequelizeOp = map[sqlOp] ?? Op.eq;
    return { [column]: { [sequelizeOp]: value } };
  };

  switch (op) {
    case "eq":
      if (isJsonExpr) {
        return Sequelize.where(left, value as never);
      }
      return { [column]: value };
    case "neq":
      return compare("!=");
    case "gt":
      return compare(">");
    case "gte":
      return compare(">=");
    case "lt":
      return compare("<");
    case "lte":
      return compare("<=");
    case "like":
      return compare("LIKE");
    case "ilike":
      if (isJsonExpr) {
        return Sequelize.where(
          Sequelize.fn("LOWER", left),
          "LIKE",
          String(value).toLowerCase(),
        );
      }
      return sequelizeWhereIlike(column, String(value));
    case "is":
      if (value !== null) {
        throw new Error("filter(..., 'is', ...) only supports null");
      }
      if (isJsonExpr) {
        return Sequelize.where(left, "IS", null);
      }
      return { [column]: { [Op.is]: null } };
    case "in":
      if (!Array.isArray(value)) {
        throw new Error("filter(..., 'in', ...) requires an array value");
      }
      return compare("IN");
    default:
      throw new Error(`Unsupported filter operator: ${operator}`);
  }
}

function unquote(s: string): string {
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

function splitTopLevel(expr: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]!;
    if (ch === "(") depth++;
    if (ch === ")" && depth > 0) depth--;
    if (ch === sep && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function parseOrExpression(expr: string): WhereOptions {
  const branches = splitTopLevel(expr, ",");
  if (branches.length === 1) return parseFilterAtom(branches[0]!);
  return { [Op.or]: branches.map(parseFilterAtom) };
}

function modelHasUuidStringId(model: ModelStatic<Model>): boolean {
  const idAttr = model.getAttributes().id;
  if (!idAttr?.primaryKey) return false;
  const typeKey =
    idAttr.type && typeof idAttr.type === "object" && "key" in idAttr.type
      ? String((idAttr.type as { key?: string }).key ?? "")
      : "";
  return typeKey === "CHAR" || typeKey === "UUID" || typeKey === "STRING";
}

async function resolveEmitAccountId(
  table: string,
  row: Record<string, unknown>,
  clientOptions: DbClientOptions,
): Promise<string | undefined> {
  if (clientOptions.accountId) return clientOptions.accountId;
  const accountId = row.account_id;
  if (typeof accountId === "string" && accountId) return accountId;
  if (table === "messages" || table === "message_reactions") {
    const conversationId = row.conversation_id;
    if (typeof conversationId === "string" && conversationId) {
      const conv = await WaConversation.findByPk(conversationId, {
        attributes: ["account_id"],
      });
      const fromConv = conv?.get("account_id");
      if (typeof fromConv === "string" && fromConv) return fromConv;
    }
  }
  return undefined;
}

async function emitRowsChange(
  table: string,
  eventType: WaChangeEventType,
  rows: Record<string, unknown>[],
  clientOptions: DbClientOptions,
): Promise<void> {
  if (!REALTIME_TABLES.has(table)) return;
  for (const row of rows) {
    const accountId = await resolveEmitAccountId(table, row, clientOptions);
    if (!accountId) continue;
    emitWaChange(accountId, table, eventType, row);
  }
}

function withGeneratedIds(
  model: ModelStatic<Model>,
  rows: Record<string, unknown>[],
): Record<string, unknown>[] {
  if (!modelHasUuidStringId(model)) return rows;
  return rows.map((row) =>
    row.id === undefined || row.id === null
      ? { ...row, id: randomUUID() }
      : row,
  );
}

/** Keep MySQL `phone_normalized` in lockstep with `phone` (Postgres used a generated column). */
function prepareContactRows(
  table: string,
  rows: Record<string, unknown>[],
): Record<string, unknown>[] {
  if (table !== "contacts" && table !== "wa_contacts") return rows;
  return rows.map((row) => withPhoneNormalized(row));
}

function prepareContactPatch(
  table: string,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  if (table !== "contacts" && table !== "wa_contacts") return patch;
  return withPhoneNormalized(patch);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class QueryBuilder<TResult = any> {
  private readonly table: string;
  private readonly clientOptions: DbClientOptions;

  private mutation: MutationOp = "select";
  private attributes: string[] | undefined;
  private selectEmbeds: ParsedEmbed[] = [];
  private selectOptions: SelectOptions = {};
  private deleteOptions: DeleteOptions = {};
  private andFilters: WhereOptions[] = [];
  private orExpressions: string[] = [];
  private orderBy: OrderItem[] = [];
  private limitN: number | undefined;
  private rangeFrom: number | undefined;
  private rangeTo: number | undefined;
  private terminal: TerminalMode = "many";
  private insertRows: Record<string, unknown>[] | undefined;
  private updatePatch: Record<string, unknown> | undefined;
  private upsertRows: Record<string, unknown>[] | undefined;
  private upsertOptions: UpsertOptions = {};
  private returningSelect: string | undefined;

  constructor(table: string, clientOptions: DbClientOptions = {}) {
    this.table = table;
    this.clientOptions = clientOptions;
  }

  select(
    columns?: string,
    options?: SelectOptions,
  ): QueryBuilder<TResult> {
    if (this.mutation !== "select" && this.returningSelect === undefined) {
      this.returningSelect = columns;
      if (options) this.selectOptions = { ...this.selectOptions, ...options };
      return this as QueryBuilder<TResult>;
    }
    this.mutation = "select";
    const parsed = parseSelect(columns);
    this.attributes = parsed.attributes;
    this.selectEmbeds = parsed.embeds;
    if (options) this.selectOptions = options;
    return this as QueryBuilder<TResult>;
  }

  insert(row: Record<string, unknown> | Record<string, unknown>[]): this {
    this.mutation = "insert";
    this.insertRows = Array.isArray(row) ? row : [row];
    return this;
  }

  update(patch: Record<string, unknown>): this {
    this.mutation = "update";
    this.updatePatch = patch;
    return this;
  }

  upsert(
    row: Record<string, unknown> | Record<string, unknown>[],
    options?: UpsertOptions,
  ): this {
    this.mutation = "upsert";
    this.upsertRows = Array.isArray(row) ? row : [row];
    if (options) this.upsertOptions = options;
    return this;
  }

  delete(options?: DeleteOptions): this {
    this.mutation = "delete";
    if (options) this.deleteOptions = options;
    return this;
  }

  eq(column: string, value: unknown): this {
    if (value === null) {
      this.andFilters.push({ [column]: { [Op.is]: null } });
    } else {
      this.andFilters.push({ [column]: value });
    }
    return this;
  }

  neq(column: string, value: unknown): this {
    this.andFilters.push({ [column]: { [Op.ne]: value } });
    return this;
  }

  gt(column: string, value: unknown): this {
    this.andFilters.push({ [column]: { [Op.gt]: value } });
    return this;
  }

  gte(column: string, value: unknown): this {
    this.andFilters.push({ [column]: { [Op.gte]: value } });
    return this;
  }

  lt(column: string, value: unknown): this {
    this.andFilters.push({ [column]: { [Op.lt]: value } });
    return this;
  }

  lte(column: string, value: unknown): this {
    this.andFilters.push({ [column]: { [Op.lte]: value } });
    return this;
  }

  like(column: string, value: string): this {
    this.andFilters.push({ [column]: { [Op.like]: value } });
    return this;
  }

  ilike(column: string, value: string): this {
    this.andFilters.push(sequelizeWhereIlike(column, value));
    return this;
  }

  is(column: string, value: null): this {
    if (value !== null) {
      throw new Error("is() only supports null in this adapter");
    }
    this.andFilters.push({ [column]: { [Op.is]: null } });
    return this;
  }

  in(column: string, values: unknown[]): this {
    this.andFilters.push({ [column]: { [Op.in]: values } });
    return this;
  }

  contains(column: string, value: unknown): this {
    if (typeof value === "string") {
      this.andFilters.push(jsonContains(column, value));
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string") {
          this.andFilters.push(jsonContains(column, item));
          break;
        }
      }
    }
    return this;
  }

  filter(column: string, operator: string, value: unknown): this {
    this.andFilters.push(applyFilterOp(column, operator, value));
    return this;
  }

  or(expression: string): this {
    this.orExpressions.push(expression);
    return this;
  }

  order(
    column: string,
    options?: { ascending?: boolean; nullsFirst?: boolean },
  ): this {
    const dir = options?.ascending === false ? "DESC" : "ASC";
    this.orderBy.push([column, dir]);
    return this;
  }

  limit(n: number): this {
    this.limitN = n;
    return this;
  }

  range(from: number, to: number): this {
    this.rangeFrom = from;
    this.rangeTo = to;
    return this;
  }

  single(): Promise<DbResult<TResult extends (infer U)[] ? U : TResult>> {
    this.terminal = "single";
    return this.run() as Promise<
      DbResult<TResult extends (infer U)[] ? U : TResult>
    >;
  }

  maybeSingle(): Promise<
    DbResult<(TResult extends (infer U)[] ? U : TResult) | null>
  > {
    this.terminal = "maybeSingle";
    return this.run() as Promise<
      DbResult<(TResult extends (infer U)[] ? U : TResult) | null>
    >;
  }

  /** @internal used by DB proxy deserializer */
  _setTerminal(mode: TerminalMode): void {
    this.terminal = mode;
  }

  then<TResult1 = DbResult<TResult>, TResult2 = never>(
    onfulfilled?:
      | ((value: DbResult<TResult>) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }

  private buildWhere(rootFilters: WhereOptions[]): WhereOptions {
    const parts: WhereOptions[] = [...rootFilters];
    for (const expr of this.orExpressions) {
      parts.push(parseOrExpression(expr));
    }
    if (parts.length === 0) return {};
    if (parts.length === 1) return parts[0]!;
    return { [Op.and]: parts };
  }

  /**
   * Split `assoc.column` filters onto matching embeds; leave the rest
   * on the parent WHERE.
   */
  private partitionAssociationFilters(
    model: ModelStatic<Model>,
    embeds: ParsedEmbed[],
  ): {
    rootFilters: WhereOptions[];
    nestedWheres: Map<string, WhereOptions[]>;
  } {
    const rootFilters: WhereOptions[] = [];
    const nestedWheres = new Map<string, WhereOptions[]>();
    if (embeds.length === 0) {
      return { rootFilters: [...this.andFilters], nestedWheres };
    }

    for (const part of this.andFilters) {
      const peeled = peelAssociationFilter(part);
      if (!peeled) {
        rootFilters.push(part);
        continue;
      }
      const embed = embeds.find(
        (e) => e.key === peeled.assoc || e.resource === peeled.assoc,
      );
      if (!embed) {
        rootFilters.push(part);
        continue;
      }
      const assoc = findAssociation(model, embed);
      const as = String(assoc.as);
      const list = nestedWheres.get(as) ?? [];
      list.push({ [peeled.column]: peeled.value });
      nestedWheres.set(as, list);
    }
    return { rootFilters, nestedWheres };
  }

  private pagination() {
    let limit = this.limitN;
    let offset: number | undefined;
    if (this.rangeFrom !== undefined && this.rangeTo !== undefined) {
      offset = this.rangeFrom;
      limit = this.rangeTo - this.rangeFrom + 1;
    }
    return { limit, offset };
  }

  private resolveSelect(
    model: ModelStatic<Model>,
    nestedWheres: Map<string, WhereOptions[]>,
  ): {
    attributes: string[] | undefined;
    include: Includeable[] | undefined;
    embeds: ParsedEmbed[];
  } {
    if (this.mutation === "select") {
      return {
        attributes: this.attributes,
        include:
          this.selectEmbeds.length > 0
            ? buildSequelizeIncludes(model, this.selectEmbeds, nestedWheres)
            : undefined,
        embeds: this.selectEmbeds,
      };
    }
    if (this.returningSelect) {
      const parsed = parseSelect(this.returningSelect);
      return {
        attributes: parsed.attributes,
        include:
          parsed.embeds.length > 0
            ? buildSequelizeIncludes(model, parsed.embeds, nestedWheres)
            : undefined,
        embeds: parsed.embeds,
      };
    }
    return { attributes: this.attributes, include: undefined, embeds: [] };
  }

  async run(): Promise<DbResult<TResult>> {
    try {
      await ensureDbReady();
      const model = resolveModel(this.table);
      const embedsPreview =
        this.mutation === "select"
          ? this.selectEmbeds
          : this.returningSelect
            ? parseSelect(this.returningSelect).embeds
            : [];
      const { rootFilters, nestedWheres } = this.partitionAssociationFilters(
        model,
        embedsPreview,
      );
      const where = this.buildWhere(rootFilters);
      const { limit, offset } = this.pagination();
      const { attributes: attrs, include, embeds } = this.resolveSelect(
        model,
        nestedWheres,
      );

      if (this.mutation === "select") {
        if (this.selectOptions.head) {
          const count = await model.count({ where });
          return {
            data: null as TResult,
            error: null,
            count:
              this.selectOptions.count === "exact" ? count : count,
          };
        }

        const findOpts = {
          where,
          attributes: attrs,
          include,
          order: this.orderBy.length > 0 ? this.orderBy : undefined,
          limit,
          offset,
        };

        const wantCount = this.selectOptions.count === "exact";
        if (wantCount) {
          const [rows, count] = await Promise.all([
            model.findAll(findOpts),
            model.count({ where }),
          ]);
          return this.finalizeMany(rows, count, model, embeds);
        }

        const rows = await model.findAll(findOpts);
        return this.finalizeMany(rows, null, model, embeds);
      }

      if (this.mutation === "insert") {
        const payload = prepareContactRows(
          this.table,
          withGeneratedIds(model, this.insertRows ?? []),
        );
        const created = await model.bulkCreate(payload as never[], {
          validate: true,
          individualHooks: this.table === "contacts",
        });
        const result = this.finalizeMutationRows(created);
        if (!result.error) {
          const plain = created.map((r) => serializeValue(plainRow(r))) as Record<
            string,
            unknown
          >[];
          await emitRowsChange(this.table, "INSERT", plain, this.clientOptions);
        }
        return result;
      }

      if (this.mutation === "update") {
        const patch = prepareContactPatch(this.table, this.updatePatch ?? {});
        // Capture PKs before the write. Re-selecting with the same WHERE
        // after a status advance (e.g. `.in('status', ['sent'])` then
        // patch status→delivered) returns zero rows, so Socket.IO never
        // saw the UPDATE and the inbox needed a refresh for ticks.
        const matched = await model.findAll({
          where,
          attributes: ["id"],
          limit,
          offset,
        });
        const ids = matched
          .map((r) => r.get("id") as string | number | null | undefined)
          .filter((id): id is string | number => id != null);
        await model.update(patch, { where });
        const rows =
          ids.length === 0
            ? []
            : await model.findAll({
                where: { id: { [Op.in]: ids } },
                attributes: attrs,
                include,
                order: this.orderBy.length > 0 ? this.orderBy : undefined,
              });
        const result = this.finalizeMutationRows(rows, model, embeds);
        if (!result.error) {
          const plain = rows.map((r) =>
            remapEmbedKeys(
              serializeValue(plainRow(r)) as Record<string, unknown>,
              model,
              embeds,
            ),
          );
          await emitRowsChange(this.table, "UPDATE", plain, this.clientOptions);
        }
        return result;
      }

      if (this.mutation === "upsert") {
        const rows = prepareContactRows(
          this.table,
          withGeneratedIds(model, this.upsertRows ?? []),
        );
        const conflictFields = this.upsertOptions.onConflict
          ?.split(",")
          .map((s) => s.trim())
          .filter(Boolean);

        const out: Model[] = [];
        for (const row of rows) {
          if (this.upsertOptions.ignoreDuplicates && conflictFields?.length) {
            try {
              const created = await model.create(row as never, { validate: true });
              out.push(created);
            } catch {
              // duplicate — skip
            }
          } else {
            const [instance] = await model.upsert(row as never, {
              conflictFields,
            });
            out.push(instance);
          }
        }
        const result = this.finalizeMutationRows(out);
        if (!result.error && out.length > 0) {
          const plain = out.map((r) => serializeValue(plainRow(r))) as Record<
            string,
            unknown
          >[];
          await emitRowsChange(this.table, "UPDATE", plain, this.clientOptions);
        }
        return result;
      }

      if (this.mutation === "delete") {
        let deletedPlain: Record<string, unknown>[] = [];
        if (REALTIME_TABLES.has(this.table)) {
          const before = await model.findAll({ where });
          deletedPlain = before.map(
            (r) => serializeValue(plainRow(r)) as Record<string, unknown>,
          );
        }
        const destroyed = await model.destroy({ where });
        if (deletedPlain.length > 0) {
          await emitRowsChange(
            this.table,
            "DELETE",
            deletedPlain,
            this.clientOptions,
          );
        }
        const result: DbResult<TResult> = {
          data: null as TResult,
          error: null,
        };
        if (this.deleteOptions.count === "exact") {
          result.count = destroyed;
        }
        return result;
      }

      return {
        data: null as TResult,
        error: postgrestError(`Unknown mutation for table ${this.table}`),
      };
    } catch (err) {
      return { data: null as TResult, error: toDbError(err) };
    }
  }

  private finalizeMany(
    rows: Model[],
    count: number | null,
    model: ModelStatic<Model>,
    embeds: ParsedEmbed[],
  ): DbResult<TResult> {
    const mapped = rows.map((r) =>
      remapEmbedKeys(
        serializeValue(plainRow(r)) as Record<string, unknown>,
        model,
        embeds,
      ),
    );
    if (this.terminal === "single") {
      if (rows.length !== 1) {
        return {
          data: null as TResult,
          error: postgrestError(
            rows.length === 0
              ? "JSON object requested, multiple (or no) rows returned"
              : "JSON object requested, multiple rows returned",
            "PGRST116",
          ),
          count,
        };
      }
      return {
        data: mapped[0] as TResult,
        error: null,
        count,
      };
    }
    if (this.terminal === "maybeSingle") {
      if (rows.length > 1) {
        return {
          data: null as TResult,
          error: postgrestError(
            "JSON object requested, multiple rows returned",
            "PGRST116",
          ),
          count,
        };
      }
      return {
        data: (rows.length === 0 ? null : mapped[0]) as TResult,
        error: null,
        count,
      };
    }
    return { data: mapped as TResult, error: null, count };
  }

  private finalizeMutationRows(
    rows: Model[],
    model?: ModelStatic<Model>,
    embeds: ParsedEmbed[] = [],
  ): DbResult<TResult> {
    const serialized = rows.map((r) => {
      const plain = serializeValue(plainRow(r)) as Record<string, unknown>;
      return model ? remapEmbedKeys(plain, model, embeds) : plain;
    });
    if (this.terminal === "single") {
      if (serialized.length !== 1) {
        return {
          data: null as TResult,
          error: postgrestError(
            "JSON object requested, multiple (or no) rows returned",
            "PGRST116",
          ),
        };
      }
      return { data: serialized[0] as TResult, error: null };
    }
    if (this.terminal === "maybeSingle") {
      if (serialized.length > 1) {
        return {
          data: null as TResult,
          error: postgrestError(
            "JSON object requested, multiple rows returned",
            "PGRST116",
          ),
        };
      }
      return {
        data: (serialized[0] ?? null) as TResult,
        error: null,
      };
    }

    const data = (
      serialized.length === 1 ? serialized[0] : serialized
    ) as TResult;
    return { data, error: null };
  }
}

async function executeRpc(
  fn: string,
  args: Record<string, unknown> = {},
  options: DbClientOptions = {},
): Promise<DbResult<unknown>> {
  try {
    await ensureDbReady();

    if (fn === "touch_presence") {
      const userId = options.userId;
      const accountId = options.accountId;
      if (userId == null || !accountId) {
        return {
          data: null,
          error: postgrestError("No account for caller", "42501"),
        };
      }
      const status = args.p_status === "away" ? "away" : "online";
      const now = new Date();
      const [presenceRow] = await WaMemberPresence.upsert(
        {
          user_id: userId,
          account_id: accountId,
          status,
          last_seen_at: now,
        },
        { conflictFields: ["user_id"] },
      );
      const plain = serializeValue(plainRow(presenceRow)) as Record<
        string,
        unknown
      >;
      emitWaChange(accountId, "member_presence", "UPDATE", plain);
      return { data: null, error: null };
    }

    if (!PORTED_RPCS.has(fn)) {
      return {
        data: null,
        error: postgrestError(`rpc ${fn} not yet ported`, "42883"),
      };
    }
    const data = await dispatchRpc(fn, args, options);
    return { data, error: null };
  } catch (err) {
    if (err instanceof RpcError) {
      return { data: null, error: postgrestError(err.message, err.code) };
    }
    return { data: null, error: toDbError(err) };
  }
}

export function createDbClient(options: DbClientOptions = {}) {
  return {
    from(table: string) {
      return new QueryBuilder(table, options);
    },
    rpc(fn: string, args?: Record<string, unknown>) {
      return executeRpc(fn, args ?? {}, options);
    },
  };
}

/** Structural client type shared by server QueryBuilder and browser ProxyQueryBuilder. */
export type DbClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any;
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => Promise<DbResult<unknown>>;
  auth?: {
    getUser: () => Promise<{
      data: { user: { id: string | number; email?: string | null } | null };
      error: null;
    }>;
    getSession?: () => Promise<{
      data: {
        session: {
          user: { id: string | number; email?: string | null };
        } | null;
      };
      error: null;
    }>;
    [key: string]: unknown;
  };
  channel?: (name: string) => unknown;
  removeChannel?: (channel: unknown) => void;
  storage?: unknown;
};

let adminSingleton: DbClient | null = null;

export function createAdminClient(): DbClient {
  if (!adminSingleton) {
    adminSingleton = createDbClient();
  }
  return adminSingleton;
}

/** Deserialize a proxy payload into a QueryBuilder run (server-only). */
export async function runProxiedQuery(body: {
  table: string;
  clientOptions?: DbClientOptions;
  steps: ProxiedStep[];
}): Promise<DbResult<unknown>> {
  const b = new QueryBuilder(body.table, body.clientOptions ?? {});
  for (const step of body.steps) {
    applyProxiedStep(b, step);
  }
  return b.run();
}

export type ProxiedStep =
  | { op: "select"; columns?: string; options?: SelectOptions }
  | { op: "insert"; rows: Record<string, unknown>[] }
  | { op: "update"; patch: Record<string, unknown> }
  | { op: "upsert"; rows: Record<string, unknown>[]; options?: UpsertOptions }
  | { op: "delete"; options?: DeleteOptions }
  | { op: "eq"; column: string; value: unknown }
  | { op: "neq"; column: string; value: unknown }
  | { op: "gt"; column: string; value: unknown }
  | { op: "gte"; column: string; value: unknown }
  | { op: "lt"; column: string; value: unknown }
  | { op: "lte"; column: string; value: unknown }
  | { op: "like"; column: string; value: string }
  | { op: "ilike"; column: string; value: string }
  | { op: "is"; column: string; value: null }
  | { op: "in"; column: string; values: unknown[] }
  | { op: "contains"; column: string; value: unknown }
  | { op: "filter"; column: string; operator: string; value: unknown }
  | { op: "or"; expression: string }
  | { op: "order"; column: string; ascending?: boolean }
  | { op: "limit"; n: number }
  | { op: "range"; from: number; to: number }
  | { op: "single" }
  | { op: "maybeSingle" };

function applyProxiedStep(b: QueryBuilder, step: ProxiedStep): void {
  switch (step.op) {
    case "select":
      b.select(step.columns, step.options);
      break;
    case "insert":
      b.insert(step.rows);
      break;
    case "update":
      b.update(step.patch);
      break;
    case "upsert":
      b.upsert(step.rows, step.options);
      break;
    case "delete":
      b.delete(step.options);
      break;
    case "eq":
      b.eq(step.column, step.value);
      break;
    case "neq":
      b.neq(step.column, step.value);
      break;
    case "gt":
      b.gt(step.column, step.value);
      break;
    case "gte":
      b.gte(step.column, step.value);
      break;
    case "lt":
      b.lt(step.column, step.value);
      break;
    case "lte":
      b.lte(step.column, step.value);
      break;
    case "like":
      b.like(step.column, step.value);
      break;
    case "ilike":
      b.ilike(step.column, step.value);
      break;
    case "is":
      b.is(step.column, step.value);
      break;
    case "in":
      b.in(step.column, step.values);
      break;
    case "contains":
      b.contains(step.column, step.value);
      break;
    case "filter":
      b.filter(step.column, step.operator, step.value);
      break;
    case "or":
      b.or(step.expression);
      break;
    case "order":
      b.order(step.column, { ascending: step.ascending });
      break;
    case "limit":
      b.limit(step.n);
      break;
    case "range":
      b.range(step.from, step.to);
      break;
    case "single":
      b._setTerminal("single");
      break;
    case "maybeSingle":
      b._setTerminal("maybeSingle");
      break;
    default:
      break;
  }
}