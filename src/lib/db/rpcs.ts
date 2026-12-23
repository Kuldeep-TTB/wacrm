import { randomUUID } from "node:crypto";

import Sequelize, { Op, QueryTypes, Transaction } from "sequelize";

import sequelize from "@/db/database";
import WaAccount from "@/db/models/WaAccount";
import WaAccountInvitation from "@/db/models/WaAccountInvitation";
import WaAiConfig from "@/db/models/WaAiConfig";
import WaAutomation from "@/db/models/WaAutomation";
import WaAutomationLog from "@/db/models/WaAutomationLog";
import WaBroadcast from "@/db/models/WaBroadcast";
import WaBroadcastRecipient from "@/db/models/WaBroadcastRecipient";
import WaContact from "@/db/models/WaContact";
import WaContactNote from "@/db/models/WaContactNote";
import WaConversation from "@/db/models/WaConversation";
import WaCustomField from "@/db/models/WaCustomField";
import WaDeal from "@/db/models/WaDeal";
import WaFlow from "@/db/models/WaFlow";
import WaFlowNode from "@/db/models/WaFlowNode";
import WaFlowRun from "@/db/models/WaFlowRun";
import WaMemberPresence from "@/db/models/WaMemberPresence";
import WaMessage from "@/db/models/WaMessage";
import WaMessageTemplate from "@/db/models/WaMessageTemplate";
import WaNotification from "@/db/models/WaNotification";
import WaPipeline from "@/db/models/WaPipeline";
import WaPipelineStage from "@/db/models/WaPipelineStage";
import WaProfile, { type WaAccountRole } from "@/db/models/WaProfile";
import WaTag from "@/db/models/WaTag";
import WaWebhookEndpoint from "@/db/models/WaWebhookEndpoint";
import WaWhatsappConfig from "@/db/models/WaWhatsappConfig";
import {
  hasMinRole,
  isAccountRole,
  type AccountRole,
} from "@/lib/auth/roles";
import { initModels } from "@/db/models";
import { resolveFallbackPolicy } from "@/lib/flows/fallback";
import { DELIVERY_LOCK_STALE_MS } from "@/lib/whatsapp/broadcast-delivery-lease";

import type { DbClientOptions } from "./query-client";

export class RpcError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "RpcError";
    this.code = code;
  }
}

function iso(d: Date | null | undefined): string | null {
  if (!d) return null;
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

function asUserId(value: unknown, label = "user id"): number {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    return Number(value);
  }
  throw new RpcError(`Invalid ${label}`, "22023");
}

function requireCallerUserId(options: DbClientOptions): number {
  if (options.userId == null) {
    throw new RpcError("Unauthorized", "42501");
  }
  return options.userId;
}

async function callerProfile(
  userId: number,
  transaction?: Transaction,
  lock = false,
): Promise<WaProfile> {
  const row = await WaProfile.findOne({
    where: { user_id: userId },
    transaction,
    lock: lock ? Transaction.LOCK.UPDATE : undefined,
  });
  if (!row) {
    throw new RpcError("Caller has no account", "42501");
  }
  return row;
}

async function resolveAccountId(
  options: DbClientOptions,
  transaction?: Transaction,
): Promise<string> {
  if (options.accountId) return options.accountId;
  const userId = requireCallerUserId(options);
  const profile = await callerProfile(userId, transaction);
  return profile.account_id;
}

function assertAccountMember(
  profile: WaProfile,
  accountId: string,
  min: AccountRole,
): void {
  if (profile.account_id !== accountId || !hasMinRole(profile.account_role, min)) {
    throw new RpcError("Forbidden", "42501");
  }
}

function serializeRow(row: { get: (opts: { plain: true }) => Record<string, unknown> }): Record<string, unknown> {
  const plain = row.get({ plain: true });
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(plain)) {
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

async function detachMemberToPersonalAccount(
  userId: number,
  accountId: string,
  transaction: Transaction,
): Promise<string> {
  const profile = await WaProfile.findOne({
    where: { user_id: userId, account_id: accountId },
    transaction,
    lock: Transaction.LOCK.UPDATE,
  });
  if (!profile) {
    throw new RpcError("Target user is not a member of this account", "22023");
  }

  const newAccountId = randomUUID();
  await WaAccount.create(
    {
      id: newAccountId,
      name:
        profile.full_name?.trim() ||
        profile.email?.trim() ||
        "My account",
      owner_user_id: userId,
    },
    { transaction },
  );

  await profile.update(
    { account_id: newAccountId, account_role: "owner" },
    { transaction },
  );

  await WaConversation.update(
    { assigned_agent_id: null },
    {
      where: { account_id: accountId, assigned_agent_id: userId },
      transaction,
    },
  );

  await WaAiConfig.update(
    { handoff_agent_id: null },
    {
      where: { account_id: accountId, handoff_agent_id: userId },
      transaction,
    },
  );

  await WaNotification.destroy({
    where: { account_id: accountId, user_id: userId },
    transaction,
  });

  return newAccountId;
}

async function peekInvitation(args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const tokenHash = args.p_token_hash;
  if (typeof tokenHash !== "string" || !tokenHash) {
    return { ok: false, reason: "not_found" };
  }

  const inv = await WaAccountInvitation.findOne({
    where: { token_hash: tokenHash },
  });
  if (!inv) {
    return { ok: false, reason: "not_found" };
  }
  if (inv.accepted_at) {
    return { ok: false, reason: "used" };
  }
  if (inv.expires_at <= new Date()) {
    return { ok: false, reason: "expired" };
  }

  const account = await WaAccount.findByPk(inv.account_id, {
    attributes: ["name"],
  });

  return {
    ok: true,
    account_name: account?.name ?? null,
    role: inv.role,
    expires_at: iso(inv.expires_at),
  };
}

async function redeemInvitation(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<string> {
  const callerId = requireCallerUserId(options);
  const tokenHash = args.p_token_hash;
  if (typeof tokenHash !== "string" || !tokenHash) {
    throw new RpcError("Invitation not found", "22023");
  }

  return sequelize.transaction(async (transaction) => {
    const inv = await WaAccountInvitation.findOne({
      where: { token_hash: tokenHash },
      lock: Transaction.LOCK.UPDATE,
      transaction,
    });
    if (!inv) {
      throw new RpcError("Invitation not found", "22023");
    }
    if (inv.accepted_at) {
      throw new RpcError("Invitation has already been redeemed", "22023");
    }
    if (inv.expires_at <= new Date()) {
      throw new RpcError("Invitation has expired", "22023");
    }

    const profile = await callerProfile(callerId, transaction, true);
    const oldAccount = await WaAccount.findByPk(profile.account_id, { transaction });
    if (!oldAccount) {
      throw new RpcError("Caller has no profile", "42501");
    }

    if (profile.account_id === inv.account_id) {
      throw new RpcError(
        "You are already a member of this account",
        "23505",
      );
    }

    if (oldAccount.owner_user_id !== callerId) {
      throw new RpcError(
        "You are already in a shared account; sign up with a different email to join this one",
        "23505",
      );
    }

    const oldAccountId = profile.account_id;
    const hasData = await accountHasDomainData(oldAccountId, transaction);
    if (hasData) {
      throw new RpcError(
        "Your account already contains data; sign up with a different email to join this one",
        "23505",
      );
    }

    await profile.update(
      { account_id: inv.account_id, account_role: inv.role },
      { transaction },
    );

    await inv.update(
      { accepted_at: new Date(), accepted_by_user_id: callerId },
      { transaction },
    );

    await WaAccount.destroy({ where: { id: oldAccountId }, transaction });

    return inv.account_id;
  });
}

async function accountHasDomainData(
  accountId: string,
  transaction: Transaction,
): Promise<boolean> {
  const where = { where: { account_id: accountId }, transaction, limit: 1 };
  const checks = await Promise.all([
    WaContact.findOne(where),
    WaConversation.findOne(where),
    WaBroadcast.findOne(where),
    WaAutomation.findOne(where),
    WaFlow.findOne(where),
    WaPipeline.findOne(where),
    WaMessageTemplate.findOne(where),
    WaTag.findOne(where),
    WaCustomField.findOne(where),
    WaContactNote.findOne(where),
    WaWhatsappConfig.findOne(where),
  ]);
  return checks.some(Boolean);
}

async function leaveAccount(options: DbClientOptions): Promise<string> {
  const callerId = requireCallerUserId(options);

  return sequelize.transaction(async (transaction) => {
    const profile = await callerProfile(callerId, transaction, true);
    if (profile.account_role === "owner") {
      throw new RpcError(
        "The account owner cannot leave; transfer ownership first",
        "22023",
      );
    }
    return detachMemberToPersonalAccount(
      callerId,
      profile.account_id,
      transaction,
    );
  });
}

async function setMemberRole(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<null> {
  const callerId = requireCallerUserId(options);
  const targetId = asUserId(args.p_user_id);
  const newRoleRaw = args.p_new_role ?? args.p_role;
  if (!isAccountRole(newRoleRaw)) {
    throw new RpcError("Invalid role", "22023");
  }
  const newRole = newRoleRaw;

  const caller = await callerProfile(callerId);
  if (!hasMinRole(caller.account_role, "admin")) {
    throw new RpcError(
      "This action requires the admin role or higher",
      "42501",
    );
  }
  if (targetId === callerId) {
    throw new RpcError("Cannot change your own role", "22023");
  }

  const target = await WaProfile.findOne({ where: { user_id: targetId } });
  if (!target) {
    throw new RpcError("Target user not found", "22023");
  }
  if (target.account_id !== caller.account_id) {
    throw new RpcError(
      "Target user is not a member of your account",
      "42501",
    );
  }
  if (target.account_role === "owner") {
    throw new RpcError(
      "Use transfer_account_ownership to demote an owner",
      "22023",
    );
  }
  if (newRole === "owner") {
    throw new RpcError(
      "Use transfer_account_ownership to promote to owner",
      "22023",
    );
  }

  await target.update({ account_role: newRole as WaAccountRole });
  return null;
}

async function removeAccountMember(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<string> {
  const callerId = requireCallerUserId(options);
  const targetId = asUserId(args.p_user_id);

  return sequelize.transaction(async (transaction) => {
    await WaProfile.findAll({
      where: { user_id: { [Op.in]: [callerId, targetId] } },
      order: [["user_id", "ASC"]],
      lock: Transaction.LOCK.UPDATE,
      transaction,
    });

    const caller = await callerProfile(callerId, transaction);
    if (!hasMinRole(caller.account_role, "admin")) {
      throw new RpcError(
        "This action requires the admin role or higher",
        "42501",
      );
    }
    if (targetId === callerId) {
      throw new RpcError(
        "Cannot remove yourself; transfer ownership or leave the account instead",
        "22023",
      );
    }

    const target = await WaProfile.findOne({
      where: { user_id: targetId },
      transaction,
    });
    if (!target) {
      throw new RpcError("Target user not found", "22023");
    }
    if (target.account_id !== caller.account_id) {
      throw new RpcError(
        "Target user is not a member of your account",
        "42501",
      );
    }
    if (target.account_role === "owner") {
      throw new RpcError(
        "Cannot remove the account owner; transfer ownership first",
        "22023",
      );
    }

    return detachMemberToPersonalAccount(
      targetId,
      target.account_id,
      transaction,
    );
  });
}

async function transferAccountOwnership(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<null> {
  const callerId = requireCallerUserId(options);
  const newOwnerId = asUserId(args.p_new_owner_user_id);

  return sequelize.transaction(async (transaction) => {
    const caller = await callerProfile(callerId, transaction, true);
    if (caller.account_role !== "owner") {
      throw new RpcError(
        "Only the account owner can transfer ownership",
        "42501",
      );
    }
    if (newOwnerId === callerId) {
      throw new RpcError("You are already the owner", "22023");
    }

    const target = await WaProfile.findOne({
      where: { user_id: newOwnerId },
      transaction,
    });
    if (!target) {
      throw new RpcError("Target user not found", "22023");
    }
    if (target.account_id !== caller.account_id) {
      throw new RpcError(
        "Target user is not a member of your account",
        "42501",
      );
    }

    await caller.update({ account_role: "admin" }, { transaction });
    await target.update({ account_role: "owner" }, { transaction });
    await WaAccount.update(
      { owner_user_id: newOwnerId },
      { where: { id: caller.account_id }, transaction },
    );
    return null;
  });
}

async function incrementAutomationExecutionCount(
  args: Record<string, unknown>,
): Promise<null> {
  const id = args.p_automation_id;
  if (typeof id !== "string" || !id) return null;
  await WaAutomation.update(
    {
      execution_count: Sequelize.literal("execution_count + 1"),
      last_executed_at: new Date(),
    },
    { where: { id } },
  );
  return null;
}

async function incrementFlowExecutionCount(
  args: Record<string, unknown>,
): Promise<null> {
  const id = args.p_flow_id;
  if (typeof id !== "string" || !id) return null;
  await WaFlow.update(
    {
      execution_count: Sequelize.literal("execution_count + 1"),
      last_executed_at: new Date(),
    },
    { where: { id } },
  );
  return null;
}

async function matchAiKnowledgeFts(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<Array<Record<string, unknown>>> {
  const accountId =
    typeof args.p_account_id === "string"
      ? args.p_account_id
      : options.accountId;
  const query = typeof args.p_query === "string" ? args.p_query.trim() : "";
  const limit = Math.max(0, Number(args.p_limit ?? args.p_match_count ?? 10));

  if (!accountId || !query || limit === 0) return [];

  const rows = await sequelize.query<{
    chunk_id: string;
    document_id: string;
    content: string;
    rank: number;
    id: string;
  }>(
  `
    SELECT
      c.id AS chunk_id,
      c.id AS id,
      c.document_id,
      c.content,
      MATCH(c.content) AGAINST (:query IN NATURAL LANGUAGE MODE) AS rank
    FROM wa_ai_knowledge_chunks c
    WHERE c.account_id = :accountId
      AND MATCH(c.content) AGAINST (:query IN NATURAL LANGUAGE MODE)
    ORDER BY rank DESC
    LIMIT :limit
  `,
    {
      replacements: { accountId, query, limit },
      type: QueryTypes.SELECT,
    },
  );

  return rows.map((r) => ({
    chunk_id: r.chunk_id,
    id: r.id,
    document_id: r.document_id,
    content: r.content,
    rank: Number(r.rank),
  }));
}

async function matchAiKnowledgeSemantic(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<Array<Record<string, unknown>>> {
  if (typeof args.p_query === "string" && args.p_query.trim()) {
    return matchAiKnowledgeFts(args, options);
  }
  return [];
}

async function broadcastDeliveryInFlight(
  args: Record<string, unknown>,
): Promise<boolean> {
  const broadcastId = args.p_broadcast_id;
  if (typeof broadcastId !== "string" || !broadcastId) return false;

  const row = await WaBroadcast.findByPk(broadcastId, {
    attributes: ["delivery_locked_at", "delivery_lease_until"],
  });
  if (!row) return false;

  const now = Date.now();
  const lockFresh =
    row.delivery_locked_at != null &&
    now - row.delivery_locked_at.getTime() < DELIVERY_LOCK_STALE_MS;
  const leaseHeld =
    row.delivery_lease_until != null && row.delivery_lease_until.getTime() > now;
  return lockFresh || leaseHeld;
}

async function recordWebhookFailure(
  args: Record<string, unknown>,
): Promise<null> {
  const endpointId = args.endpoint_id;
  const maxFailures = Number(args.max_failures);
  if (typeof endpointId !== "string" || !endpointId || !Number.isFinite(maxFailures)) {
    return null;
  }

  await WaWebhookEndpoint.update(
    {
      failure_count: Sequelize.literal("failure_count + 1"),
      is_active: Sequelize.literal(
        `CASE WHEN failure_count + 1 >= ${Math.floor(maxFailures)} THEN 0 ELSE is_active END`,
      ),
    },
    { where: { id: endpointId } },
  );
  return null;
}

/**
 * Port of Supabase `bump_conversation_on_inbound` (migration 037):
 * atomic unread++ and last-message preview refresh on inbound webhook.
 */
async function bumpConversationOnInbound(
  args: Record<string, unknown>,
): Promise<null> {
  const conversationId = args.p_conversation_id;
  const lastMessageText = args.p_last_message_text;
  if (typeof conversationId !== "string" || !conversationId) {
    throw new RpcError("p_conversation_id is required", "22023");
  }
  if (typeof lastMessageText !== "string") {
    throw new RpcError("p_last_message_text is required", "22023");
  }

  await WaConversation.update(
    {
      unread_count: Sequelize.literal("COALESCE(unread_count, 0) + 1"),
      last_message_text: lastMessageText,
      last_message_at: new Date(),
      updated_at: new Date(),
    },
    { where: { id: conversationId } },
  );
  return null;
}

async function claimAiReplySlot(
  args: Record<string, unknown>,
): Promise<boolean> {
  const conversationId = args.conversation_id;
  const maxReplies = Number(args.max_replies);
  if (typeof conversationId !== "string" || !conversationId) {
    throw new RpcError("conversation_id is required", "22023");
  }
  if (!Number.isFinite(maxReplies) || maxReplies < 0) {
    throw new RpcError("max_replies must be a non-negative number", "22023");
  }

  const [affected] = await WaConversation.update(
    { ai_reply_count: Sequelize.literal("ai_reply_count + 1") },
    {
      where: {
        id: conversationId,
        ai_reply_count: { [Op.lt]: Math.floor(maxReplies) },
        ai_autoreply_disabled: false,
        assigned_agent_id: null,
      },
    },
  );
  return affected > 0;
}

async function createBroadcastWithRecipients(
  args: Record<string, unknown>,
): Promise<
  Array<{ broadcast_id: string; recipient_id: string; contact_id: string }>
> {
  const accountId = args.p_account_id;
  const name = args.p_name;
  const templateName = args.p_template_name;
  const templateLanguage = args.p_template_language;
  const totalRecipients = Number(args.p_total_recipients);
  const contactIds = args.p_contact_ids;
  const templateParamsRaw = args.p_template_params;

  if (typeof accountId !== "string" || !accountId) {
    throw new RpcError("p_account_id is required", "22023");
  }
  const userId = asUserId(args.p_user_id, "p_user_id");
  if (typeof name !== "string" || !name) {
    throw new RpcError("p_name is required", "22023");
  }
  if (typeof templateName !== "string" || !templateName) {
    throw new RpcError("p_template_name is required", "22023");
  }
  if (typeof templateLanguage !== "string" || !templateLanguage) {
    throw new RpcError("p_template_language is required", "22023");
  }
  if (!Array.isArray(contactIds) || contactIds.length === 0) {
    throw new RpcError("p_contact_ids must be a non-empty array", "22023");
  }
  if (!Number.isFinite(totalRecipients) || totalRecipients < 0) {
    throw new RpcError("p_total_recipients is invalid", "22023");
  }

  let templateParams: unknown[] = [];
  if (Array.isArray(templateParamsRaw)) {
    templateParams = templateParamsRaw;
  } else if (typeof templateParamsRaw === "string") {
    try {
      const parsed = JSON.parse(templateParamsRaw) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error("not array");
      }
      templateParams = parsed;
    } catch {
      throw new RpcError(
        "p_template_params must be a JSON array with one params array per contact",
        "22023",
      );
    }
  } else {
    throw new RpcError(
      "p_template_params must be a JSON array with one params array per contact",
      "22023",
    );
  }

  if (templateParams.length !== contactIds.length) {
    throw new RpcError(
      `p_template_params has ${templateParams.length} entries but p_contact_ids has ${contactIds.length}`,
      "22023",
    );
  }
  for (const entry of templateParams) {
    if (!Array.isArray(entry)) {
      throw new RpcError("every p_template_params entry must be a JSON array", "22023");
    }
  }

  return sequelize.transaction(async (transaction) => {
    const broadcastId = randomUUID();
    await WaBroadcast.create(
      {
        id: broadcastId,
        account_id: accountId,
        user_id: userId,
        name,
        template_name: templateName,
        template_language: templateLanguage,
        status: "sending",
        total_recipients: Math.floor(totalRecipients),
      },
      { transaction },
    );

    const rows = contactIds.map((contactId, index) => {
      if (typeof contactId !== "string" || !contactId) {
        throw new RpcError("p_contact_ids entries must be strings", "22023");
      }
      return {
        id: randomUUID(),
        broadcast_id: broadcastId,
        contact_id: contactId,
        status: "pending" as const,
        template_params: templateParams[index] as unknown[],
      };
    });

    const created = await WaBroadcastRecipient.bulkCreate(rows, { transaction });
    return created.map((row) => ({
      broadcast_id: broadcastId,
      recipient_id: row.id,
      contact_id: row.contact_id!,
    }));
  });
}

const LEASE_TTL_MS = 5 * 60 * 1000;

async function assertBroadcastAgentAccess(
  broadcastId: string,
  options: DbClientOptions,
): Promise<WaBroadcast> {
  const broadcast = await WaBroadcast.findByPk(broadcastId);
  if (!broadcast) {
    throw new RpcError("Broadcast not found", "PGRST116");
  }
  if (options.userId != null) {
    const profile = await WaProfile.findOne({
      where: { user_id: options.userId, account_id: broadcast.account_id },
    });
    if (!profile || !hasMinRole(profile.account_role, "agent")) {
      throw new RpcError("Forbidden", "42501");
    }
  }
  return broadcast;
}

async function acquireBroadcastDeliveryLease(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<string | null> {
  const broadcastId = args.p_broadcast_id;
  if (typeof broadcastId !== "string" || !broadcastId) {
    throw new RpcError("p_broadcast_id is required", "22023");
  }
  await assertBroadcastAgentAccess(broadcastId, options);

  const now = Date.now();
  const leaseUntil = new Date(now + LEASE_TTL_MS);
  const staleBefore = new Date(now - DELIVERY_LOCK_STALE_MS);

  const [affected] = await WaBroadcast.update(
    { delivery_lease_until: leaseUntil },
    {
      where: {
        id: broadcastId,
        [Op.and]: [
          {
            [Op.or]: [
              { delivery_lease_until: null },
              { delivery_lease_until: { [Op.lt]: new Date(now) } },
            ],
          },
          {
            [Op.or]: [
              { delivery_locked_at: null },
              { delivery_locked_at: { [Op.lt]: staleBefore } },
            ],
          },
        ],
      },
    },
  );
  return affected > 0 ? leaseUntil.toISOString() : null;
}

async function renewBroadcastDeliveryLease(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<string | null> {
  const broadcastId = args.p_broadcast_id;
  const held = args.p_held;
  if (typeof broadcastId !== "string" || !broadcastId) {
    throw new RpcError("p_broadcast_id is required", "22023");
  }
  if (typeof held !== "string" || !held) {
    throw new RpcError("p_held is required", "22023");
  }
  await assertBroadcastAgentAccess(broadcastId, options);

  const heldAt = new Date(held);
  if (Number.isNaN(heldAt.getTime())) {
    throw new RpcError("p_held must be a timestamp", "22023");
  }

  const leaseUntil = new Date(Date.now() + LEASE_TTL_MS);
  const [affected] = await WaBroadcast.update(
    { delivery_lease_until: leaseUntil },
    {
      where: {
        id: broadcastId,
        delivery_lease_until: heldAt,
      },
    },
  );
  return affected > 0 ? leaseUntil.toISOString() : null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function resolveTimeZone(tz: string | null | undefined): string {
  const candidate = tz?.trim() || "UTC";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

function startOfLocalDay(now: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return new Date(`${y}-${m}-${d}T00:00:00.000Z`);
}

async function dashboardOverview(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<Record<string, unknown>> {
  const callerId = requireCallerUserId(options);
  const profile = await callerProfile(callerId);
  const accountId = profile.account_id;

  const days = Number(args.p_days);
  if (![1, 7, 30, 90].includes(days)) {
    throw new RpcError("p_days must be one of 1, 7, 30, 90", "22023");
  }

  const timeZone = resolveTimeZone(
    typeof args.p_tz === "string" ? args.p_tz : undefined,
  );
  const now = new Date();
  const todayStart = startOfLocalDay(now, timeZone);
  const periodStart = new Date(todayStart);
  periodStart.setUTCDate(periodStart.getUTCDate() - (days - 1));
  const previousStart = new Date(periodStart);
  previousStart.setUTCDate(previousStart.getUTCDate() - days);
  const previousEnd = new Date(periodStart);

  const account = await WaAccount.findByPk(accountId, {
    attributes: ["reply_target_minutes"],
  });
  const replyTargetMinutes = account?.reply_target_minutes ?? 5;

  const openConversations = await WaConversation.findAll({
    where: {
      account_id: accountId,
      status: { [Op.ne]: "closed" },
      last_inbound_at: { [Op.ne]: null },
      [Op.or]: [
        { last_reply_at: null },
        Sequelize.where(
          Sequelize.col("last_reply_at"),
          Op.lt,
          Sequelize.col("last_inbound_at"),
        ),
      ],
    },
    include: [{ model: WaContact, as: "contact", required: false }],
    order: [["last_inbound_at", "ASC"]],
    limit: 50,
  });

  const targetCutoff = new Date(now.getTime() - replyTargetMinutes * 60_000);
  const awaitingItems = openConversations.map((c) => {
    const waitingSince = c.last_inbound_at ?? c.created_at;
    return {
      conv: c,
      waitingSince,
      handedOff: Boolean(c.ai_autoreply_disabled && c.ai_handoff_summary),
    };
  });

  const failedSince = new Date(now.getTime() - 24 * 60 * 60_000);
  const failedMessages = await WaMessage.findAll({
    where: {
      sender_type: { [Op.ne]: "customer" },
      status: "failed",
      created_at: { [Op.gte]: failedSince },
    },
    include: [
      {
        model: WaConversation,
        as: "conversation",
        required: true,
        where: { account_id: accountId },
        include: [{ model: WaContact, as: "contact", required: false }],
      },
    ],
    order: [["created_at", "DESC"]],
    limit: 10,
  });

  const attention = {
    waiting: awaitingItems.length,
    oldestWaitingSince: iso(
      awaitingItems.length
        ? awaitingItems.reduce(
            (min, a) => (a.waitingSince < min ? a.waitingSince : min),
            awaitingItems[0]!.waitingSince,
          )
        : null,
    ),
    waitingOverTarget: awaitingItems.filter(
      (a) => a.waitingSince < targetCutoff,
    ).length,
    unassigned: await WaConversation.count({
      where: {
        account_id: accountId,
        status: "open",
        assigned_agent_id: null,
      },
    }),
    windowsClosing: awaitingItems.filter((a) => {
      const inbound = a.conv.last_inbound_at;
      if (!inbound) return false;
      const age = now.getTime() - inbound.getTime();
      return age >= 22 * 60 * 60_000 && age <= 24 * 60 * 60_000;
    }).length,
    failed: await WaMessage.count({
      where: {
        sender_type: { [Op.ne]: "customer" },
        status: "failed",
        created_at: { [Op.gte]: failedSince },
      },
      include: [
        {
          model: WaConversation,
          as: "conversation",
          required: true,
          where: { account_id: accountId },
        },
      ],
    }),
    failedMessages: failedMessages.map((m) => {
      const conv = (m as unknown as { conversation?: WaConversation & { contact?: WaContact } }).conversation;
      const contact = conv?.contact;
      return {
        id: m.id,
        conversationId: m.conversation_id,
        contactName: contact?.name ?? null,
        contactPhone: contact?.phone ?? null,
        preview: m.content_text ? m.content_text.slice(0, 120) : null,
        errorCode: m.error_code,
        errorTitle: m.error_title,
        at: iso(m.created_at),
      };
    }),
    queue: awaitingItems.slice(0, 6).map((a) => {
      const c = a.conv;
      const contact = (c as unknown as { contact?: WaContact }).contact;
      const inbound = c.last_inbound_at ?? now;
      return {
        conversationId: c.id,
        contactName: contact?.name ?? null,
        contactPhone: contact?.phone ?? null,
        avatarUrl: contact?.avatar_url ?? null,
        preview: c.last_message_text ? c.last_message_text.slice(0, 120) : null,
        waitingSince: iso(a.waitingSince),
        windowClosesAt: iso(new Date(inbound.getTime() + 24 * 60 * 60_000)),
        assignedAgentId:
          c.assigned_agent_id != null ? String(c.assigned_agent_id) : null,
        handedOff: a.handedOff,
      };
    }),
  };

  const periodMsgs = await WaMessage.findAll({
    attributes: ["id", "conversation_id", "sender_type", "ai_generated", "status", "created_at", "sender_id"],
    where: { created_at: { [Op.gte]: previousStart } },
    include: [
      {
        model: WaConversation,
        as: "conversation",
        required: true,
        where: { account_id: accountId },
        attributes: ["id"],
      },
    ],
    order: [
      ["conversation_id", "ASC"],
      ["created_at", "ASC"],
      ["id", "ASC"],
    ],
  });

  const humanLatencies: number[] = [];
  const humanLatenciesPrev: number[] = [];
  const aiLatencies: number[] = [];
  const teamReplyCounts = new Map<number, number>();
  const teamLatencies = new Map<number, number[]>();

  for (let i = 0; i < periodMsgs.length; i += 1) {
    const m = periodMsgs[i]!;
    if (m.sender_type !== "customer") continue;
    for (let j = i + 1; j < periodMsgs.length; j += 1) {
      const reply = periodMsgs[j]!;
      if (reply.conversation_id !== m.conversation_id) break;
      if (reply.status === "failed") continue;
      const human = reply.sender_type === "agent";
      const ai = reply.ai_generated;
      if (!human && !ai) continue;
      const minutes =
        (reply.created_at.getTime() - m.created_at.getTime()) / 60_000;
      if (m.created_at >= periodStart) {
        if (human) {
          humanLatencies.push(minutes);
          if (reply.sender_id != null) {
            teamReplyCounts.set(
              reply.sender_id,
              (teamReplyCounts.get(reply.sender_id) ?? 0) + 1,
            );
            const bucket = teamLatencies.get(reply.sender_id) ?? [];
            bucket.push(minutes);
            teamLatencies.set(reply.sender_id, bucket);
          }
        } else if (ai) {
          aiLatencies.push(minutes);
        }
      } else if (m.created_at >= previousStart && m.created_at < previousEnd) {
        if (human) humanLatenciesPrev.push(minutes);
      }
      break;
    }
  }

  const members = await WaProfile.findAll({
    where: { account_id: accountId },
    order: [["full_name", "ASC"]],
  });

  const presenceRows = await WaMemberPresence.findAll({
    where: { account_id: accountId },
  });
  const presenceByUser = new Map(
    presenceRows.map((p) => [p.user_id, p]),
  );

  const team = await Promise.all(
    members.map(async (mb) => {
      const open = await WaConversation.count({
        where: {
          account_id: accountId,
          status: { [Op.ne]: "closed" },
          assigned_agent_id: mb.user_id,
        },
      });
      const pres = presenceByUser.get(mb.user_id);
      const lat = teamLatencies.get(mb.user_id) ?? [];
      return {
        userId: String(mb.user_id),
        name: mb.full_name,
        avatarUrl: mb.avatar_url,
        role: mb.account_role,
        presence: pres?.status ?? null,
        lastSeenAt: iso(pres?.last_seen_at ?? null),
        open,
        replies: teamReplyCounts.get(mb.user_id) ?? 0,
        medianMinutes: median(lat),
      };
    }),
  );

  const aiReplies = await WaMessage.count({
    where: { ai_generated: true, created_at: { [Op.gte]: periodStart } },
    include: [
      {
        model: WaConversation,
        as: "conversation",
        required: true,
        where: { account_id: accountId },
      },
    ],
  });

  const replies = {
    medianHuman: median(humanLatencies),
    medianHumanPrevious: median(humanLatenciesPrev),
    team,
    ai: { replies: aiReplies, medianMinutes: median(aiLatencies) },
  };

  const unit = days === 1 ? "hour" : "day";
  const bucketMs = days === 1 ? 60 * 60_000 : 24 * 60 * 60_000;
  const series: Array<Record<string, unknown>> = [];
  for (
    let t = periodStart.getTime();
    t <= now.getTime();
    t += bucketMs
  ) {
    const start = new Date(t);
    const end = new Date(t + bucketMs);
    const msgsInBucket = await WaMessage.findAll({
      attributes: ["sender_type"],
      where: { created_at: { [Op.gte]: start, [Op.lt]: end } },
      include: [
        {
          model: WaConversation,
          as: "conversation",
          required: true,
          where: { account_id: accountId },
        },
      ],
    });
    series.push({
      t: start.toISOString().slice(0, 16),
      incoming: msgsInBucket.filter((m) => m.sender_type === "customer").length,
      outgoing: msgsInBucket.filter((m) => m.sender_type !== "customer").length,
      newConversations: await WaConversation.count({
        where: {
          account_id: accountId,
          created_at: { [Op.gte]: start, [Op.lt]: end },
        },
      }),
      resolved: await WaConversation.count({
        where: {
          account_id: accountId,
          status: "closed",
          closed_at: { [Op.gte]: start, [Op.lt]: end },
        },
      }),
      dealsWon: await WaDeal.count({
        where: {
          account_id: accountId,
          status: "won",
          closed_at: { [Op.gte]: start, [Op.lt]: end },
        },
      }),
    });
  }

  const customerMsgs = await WaMessage.findAll({
    attributes: ["created_at"],
    where: {
      sender_type: "customer",
      created_at: { [Op.gte]: periodStart },
    },
    include: [
      {
        model: WaConversation,
        as: "conversation",
        required: true,
        where: { account_id: accountId },
      },
    ],
  });
  const hourly = Array.from({ length: 24 }, (_, hour) =>
    customerMsgs.filter((m) => m.created_at.getUTCHours() === hour).length,
  );

  const kpis = {
    newConversations: await WaConversation.count({
      where: {
        account_id: accountId,
        created_at: { [Op.gte]: periodStart },
      },
    }),
    newConversationsPrevious: await WaConversation.count({
      where: {
        account_id: accountId,
        created_at: { [Op.gte]: previousStart, [Op.lt]: previousEnd },
      },
    }),
    resolved: await WaConversation.count({
      where: {
        account_id: accountId,
        status: "closed",
        closed_at: { [Op.gte]: periodStart },
      },
    }),
    resolvedPrevious: await WaConversation.count({
      where: {
        account_id: accountId,
        status: "closed",
        closed_at: { [Op.gte]: previousStart, [Op.lt]: previousEnd },
      },
    }),
    dealsWon: await WaDeal.count({
      where: {
        account_id: accountId,
        status: "won",
        closed_at: { [Op.gte]: periodStart },
      },
    }),
    dealsWonPrevious: await WaDeal.count({
      where: {
        account_id: accountId,
        status: "won",
        closed_at: { [Op.gte]: previousStart, [Op.lt]: previousEnd },
      },
    }),
    dealsWonValue: Number(
      (
        await WaDeal.sum("value", {
          where: {
            account_id: accountId,
            status: "won",
            closed_at: { [Op.gte]: periodStart },
          },
        })
      ) ?? 0,
    ),
    broadcastDelivered: Number(
      (
        await WaBroadcast.sum("delivered_count", {
          where: {
            account_id: accountId,
            status: { [Op.in]: ["sending", "sent"] },
          },
        })
      ) ?? 0,
    ),
    broadcastRead: Number(
      (
        await WaBroadcast.sum("read_count", {
          where: {
            account_id: accountId,
            status: { [Op.in]: ["sending", "sent"] },
          },
        })
      ) ?? 0,
    ),
    broadcastDeliveredPrevious: 0,
    broadcastReadPrevious: 0,
  };

  const pipelines = await WaPipeline.findAll({
    where: { account_id: accountId },
    order: [
      ["created_at", "ASC"],
      ["id", "ASC"],
    ],
  });

  const stages = await WaPipelineStage.findAll({
    include: [
      {
        model: WaPipeline,
        as: "pipeline",
        required: true,
        where: { account_id: accountId },
      },
    ],
    order: [
      ["position", "ASC"],
      ["created_at", "ASC"],
    ],
  });

  const pipeline = {
    pipelines: pipelines.map((p) => ({ id: p.id, name: p.name })),
    stages: await Promise.all(
      stages.map(async (s) => ({
        id: s.id,
        pipelineId: s.pipeline_id,
        name: s.name,
        color: s.color,
        dealCount: await WaDeal.count({
          where: { stage_id: s.id, status: "open" },
        }),
        totalValue: Number(
          (await WaDeal.sum("value", {
            where: { stage_id: s.id, status: "open" },
          })) ?? 0,
        ),
      })),
    ),
    stats: await Promise.all(
      pipelines.map(async (pl) => ({
        pipelineId: pl.id,
        won: await WaDeal.count({
          where: {
            pipeline_id: pl.id,
            status: "won",
            closed_at: { [Op.gte]: periodStart },
          },
        }),
        lost: await WaDeal.count({
          where: {
            pipeline_id: pl.id,
            status: "lost",
            closed_at: { [Op.gte]: periodStart },
          },
        }),
        avgDaysToWin: null,
        idleDeals: await WaDeal.count({
          where: {
            pipeline_id: pl.id,
            status: "open",
            updated_at: { [Op.lt]: new Date(now.getTime() - 7 * 86400_000) },
          },
        }),
      })),
    ),
  };

  const latestBroadcast = await WaBroadcast.findOne({
    where: {
      account_id: accountId,
      status: { [Op.in]: ["sending", "sent", "failed"] },
    },
    order: [
      [Sequelize.literal("COALESCE(scheduled_at, created_at)"), "DESC"],
    ],
  });

  const failingRuns = await WaFlowRun.findAll({
    attributes: ["flow_id"],
    where: {
      account_id: accountId,
      status: "failed",
      ended_at: { [Op.gte]: periodStart },
    },
    raw: true,
  });
  const failCounts = new Map<string, number>();
  for (const row of failingRuns as Array<{ flow_id: string }>) {
    failCounts.set(row.flow_id, (failCounts.get(row.flow_id) ?? 0) + 1);
  }
  let topFlowId: string | null = null;
  let topFailCount = 0;
  for (const [flowId, count] of failCounts) {
    if (count > topFailCount) {
      topFlowId = flowId;
      topFailCount = count;
    }
  }
  const topFlow = topFlowId
    ? await WaFlow.findByPk(topFlowId, { attributes: ["id", "name"] })
    : null;

  const campaigns = {
    latestBroadcast: latestBroadcast
      ? {
          id: latestBroadcast.id,
          name: latestBroadcast.name,
          status: latestBroadcast.status,
          at: iso(latestBroadcast.scheduled_at ?? latestBroadcast.created_at),
          recipients: latestBroadcast.total_recipients,
          delivered: latestBroadcast.delivered_count,
          read: latestBroadcast.read_count,
          replied: latestBroadcast.replied_count,
          failed: latestBroadcast.failed_count,
        }
      : null,
    automationRuns: await WaAutomationLog.count({
      where: { account_id: accountId, created_at: { [Op.gte]: periodStart } },
    }),
    automationFailed: await WaAutomationLog.count({
      where: {
        account_id: accountId,
        created_at: { [Op.gte]: periodStart },
        status: "failed",
      },
    }),
    flowFailed: await WaFlowRun.count({
      where: {
        account_id: accountId,
        status: "failed",
        ended_at: { [Op.gte]: periodStart },
      },
    }),
    topFailingFlow: topFlow
      ? { id: topFlow.id, name: topFlow.name, failed: topFailCount }
      : null,
    templatesApproved: await WaMessageTemplate.count({
      where: { account_id: accountId, status: "APPROVED" },
    }),
    templatesRejected: await WaMessageTemplate.count({
      where: { account_id: accountId, status: "REJECTED" },
    }),
  };

  const setup = {
    whatsappConnected: Boolean(
      await WaWhatsappConfig.findOne({
        where: { account_id: accountId, status: "connected" },
      }),
    ),
    hasContacts: Boolean(
      await WaContact.findOne({ where: { account_id: accountId } }),
    ),
    hasApprovedTemplate: Boolean(
      await WaMessageTemplate.findOne({
        where: { account_id: accountId, status: "APPROVED" },
      }),
    ),
    memberCount: await WaProfile.count({ where: { account_id: accountId } }),
    hasConversations: Boolean(
      await WaConversation.findOne({ where: { account_id: accountId } }),
    ),
  };

  return {
    generatedAt: iso(now),
    timeZone,
    days,
    unit,
    periodStart: iso(periodStart),
    previousStart: iso(previousStart),
    previousEnd: iso(previousEnd),
    replyTargetMinutes,
    attention,
    replies,
    volume: { series, hourly },
    kpis,
    pipeline,
    campaigns,
    setup,
  };
}

/**
 * Inbox search helper — conversation IDs whose message history
 * contains `p_query` (case-insensitive substring). Scoped to the
 * caller's account via the conversations join; messages alone have
 * no account_id column.
 */
async function searchConversationsByMessage(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<string[]> {
  const accountId = await resolveAccountId(options);
  const raw = typeof args.p_query === "string" ? args.p_query.trim() : "";
  // Strip LIKE metacharacters so the needle is a literal substring.
  const needle = raw.replace(/[%_\\]/g, "").trim();
  if (!needle) return [];

  const limit = Math.min(
    500,
    Math.max(1, Number(args.p_limit ?? 200) || 200),
  );

  const rows = await sequelize.query<{ conversation_id: string }>(
    `
    SELECT DISTINCT m.conversation_id AS conversation_id
    FROM wa_messages m
    INNER JOIN wa_conversations c ON c.id = m.conversation_id
    WHERE c.account_id = :accountId
      AND m.content_text IS NOT NULL
      AND LOWER(m.content_text) LIKE LOWER(:pattern)
    LIMIT :limit
    `,
    {
      replacements: {
        accountId,
        pattern: `%${needle}%`,
        limit,
      },
      type: QueryTypes.SELECT,
    },
  );
  return rows.map((r) => r.conversation_id);
}

async function filterContactsByTags(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<Array<Record<string, unknown>>> {
  const accountId = await resolveAccountId(options);
  const tagIds = args.p_tag_ids;
  if (!Array.isArray(tagIds) || tagIds.length === 0) return [];

  const search =
    typeof args.p_search === "string" && args.p_search.length > 0
      ? args.p_search
      : null;
  const phonePattern =
    typeof args.p_phone_pattern === "string" && args.p_phone_pattern.length > 0
      ? args.p_phone_pattern
      : null;
  const limit = Math.max(1, Number(args.p_limit ?? 25));
  const offset = Math.max(0, Number(args.p_offset ?? 0));

  const rows = await sequelize.query<{ id: string; total_count: number }>(
    `
    WITH matched AS (
      SELECT DISTINCT c.id, c.created_at
      FROM wa_contacts c
      INNER JOIN wa_contact_tags ct ON ct.contact_id = c.id
      WHERE c.account_id = :accountId
        AND ct.tag_id IN (:tagIds)
        AND (
          :search IS NULL
          OR LOWER(c.name) LIKE LOWER(:searchLike)
          OR c.phone LIKE :searchLike
          OR LOWER(c.email) LIKE LOWER(:searchLike)
        )
        AND (
          :phonePattern IS NULL
          OR c.phone_normalized LIKE :phonePattern
        )
    ),
    page AS (
      SELECT id, COUNT(*) OVER() AS total_count
      FROM matched
      ORDER BY created_at DESC, id
      LIMIT :limit OFFSET :offset
    )
    SELECT id, total_count FROM page
    `,
    {
      replacements: {
        accountId,
        tagIds,
        search,
        searchLike: search ? `%${search}%` : null,
        phonePattern,
        limit,
        offset,
      },
      type: QueryTypes.SELECT,
    },
  );

  if (rows.length === 0) return [];

  const total = Number(rows[0]!.total_count);
  const contacts = await WaContact.findAll({
    where: { id: { [Op.in]: rows.map((r) => r.id) } },
    order: [
      ["created_at", "DESC"],
      ["id", "DESC"],
    ],
  });
  const byId = new Map(contacts.map((c) => [c.id, c]));

  return rows
    .map((r) => byId.get(r.id))
    .filter((c): c is WaContact => Boolean(c))
    .map((contact) => ({
      contact: serializeRow(contact),
      total_count: total,
    }));
}

async function replaceFlowNodes(
  flowId: string,
  nodes: unknown,
  userId: number,
  transaction: Transaction,
): Promise<number> {
  if (!Array.isArray(nodes)) {
    throw new RpcError("p_nodes must be a JSON array", "22023");
  }

  const flow = await WaFlow.findOne({
    where: { id: flowId },
    lock: Transaction.LOCK.UPDATE,
    transaction,
  });
  if (!flow) {
    throw new RpcError("Flow not found", "42501");
  }

  const profile = await callerProfile(userId, transaction);
  assertAccountMember(profile, flow.account_id, "agent");

  await WaFlowNode.destroy({ where: { flow_id: flowId }, transaction });

  const payload = nodes.map((n) => {
    const node = n as Record<string, unknown>;
    return {
      id: randomUUID(),
      flow_id: flowId,
      node_key: String(node.node_key ?? ""),
      node_type: String(node.node_type ?? ""),
      config: (node.config as Record<string, unknown>) ?? {},
      position_x: Number(node.position_x ?? 0),
      position_y: Number(node.position_y ?? 0),
    };
  });
  if (payload.length > 0) {
    await WaFlowNode.bulkCreate(payload, { transaction });
  }

  const keys = new Set(payload.map((n) => n.node_key));
  const activeRuns = await WaFlowRun.findAll({
    where: { flow_id: flowId, status: "active" },
    transaction,
  });
  let cancelled = 0;
  for (const run of activeRuns) {
    if (run.current_node_key && keys.has(run.current_node_key)) continue;
    await run.update(
      {
        status: "failed",
        ended_at: new Date(),
        end_reason: "current_node_removed",
      },
      { transaction },
    );
    cancelled += 1;
  }
  return cancelled;
}

async function replaceFlowGraph(
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<number> {
  const userId = requireCallerUserId(options);
  const flowId = args.p_flow_id;
  if (typeof flowId !== "string" || !flowId) {
    throw new RpcError("p_flow_id is required", "22023");
  }
  const flowPatch = args.p_flow;
  if (!flowPatch || typeof flowPatch !== "object" || Array.isArray(flowPatch)) {
    throw new RpcError("p_flow must be a JSON object", "22023");
  }

  return sequelize.transaction(async (transaction) => {
    const cancelled = await replaceFlowNodes(
      flowId,
      args.p_nodes,
      userId,
      transaction,
    );

    const patch = flowPatch as Record<string, unknown>;
    const updates: Partial<WaFlow> = { updated_at: new Date() };
    if ("name" in patch) updates.name = String(patch.name);
    if ("description" in patch) {
      updates.description =
        patch.description == null ? null : String(patch.description);
    }
    if ("trigger_type" in patch) {
      updates.trigger_type = patch.trigger_type as WaFlow["trigger_type"];
    }
    if ("trigger_config" in patch) {
      updates.trigger_config =
        (patch.trigger_config as Record<string, unknown>) ?? {};
    }
    if ("entry_node_id" in patch) {
      updates.entry_node_id =
        patch.entry_node_id == null ? null : String(patch.entry_node_id);
    }
    if ("fallback_policy" in patch) {
      updates.fallback_policy =
        (patch.fallback_policy as Record<string, unknown>) ?? {};
    }

    await WaFlow.update(updates, { where: { id: flowId }, transaction });
    return cancelled;
  });
}

async function listTimedOutFlowRuns(
  args: Record<string, unknown>,
): Promise<Array<Record<string, unknown>>> {
  const now =
    typeof args.p_now === "string" || args.p_now instanceof Date
      ? new Date(args.p_now as string)
      : new Date();
  const limit = Math.max(0, Number(args.p_limit ?? 50));

  const runs = await WaFlowRun.findAll({
    where: { status: "active" },
    include: [{ model: WaFlow, as: "flow", required: false }],
    order: [
      ["last_advanced_at", "ASC"],
      ["id", "ASC"],
    ],
    limit: Math.min(limit * 5, 500),
  });

  const out: Array<Record<string, unknown>> = [];
  for (const run of runs) {
    const policy = resolveFallbackPolicy(
      (run as unknown as { flow?: WaFlow }).flow?.fallback_policy,
    );
    const checkMs = policy.on_timeout_hours * 3600_000;
    if (now.getTime() - run.last_advanced_at.getTime() < checkMs) continue;
    out.push({
      id: run.id,
      last_advanced_at: iso(run.last_advanced_at),
      fallback_policy:
        (run as unknown as { flow?: WaFlow }).flow?.fallback_policy ?? {},
    });
    if (out.length >= limit) break;
  }
  return out;
}

export async function dispatchRpc(
  fn: string,
  args: Record<string, unknown>,
  options: DbClientOptions,
): Promise<unknown> {
  initModels();
  switch (fn) {
    case "peek_invitation":
      return peekInvitation(args);
    case "redeem_invitation":
      return redeemInvitation(args, options);
    case "leave_account":
      return leaveAccount(options);
    case "set_member_role":
      return setMemberRole(args, options);
    case "remove_account_member":
      return removeAccountMember(args, options);
    case "transfer_account_ownership":
      return transferAccountOwnership(args, options);
    case "increment_automation_execution_count":
      return incrementAutomationExecutionCount(args);
    case "increment_flow_execution_count":
      return incrementFlowExecutionCount(args);
    case "match_ai_knowledge_fts":
      return matchAiKnowledgeFts(args, options);
    case "match_ai_knowledge_semantic":
      return matchAiKnowledgeSemantic(args, options);
    case "broadcast_delivery_in_flight":
      return broadcastDeliveryInFlight(args);
    case "record_webhook_failure":
      return recordWebhookFailure(args);
    case "bump_conversation_on_inbound":
      return bumpConversationOnInbound(args);
    case "claim_ai_reply_slot":
      return claimAiReplySlot(args);
    case "create_broadcast_with_recipients":
      return createBroadcastWithRecipients(args);
    case "acquire_broadcast_delivery_lease":
      return acquireBroadcastDeliveryLease(args, options);
    case "renew_broadcast_delivery_lease":
      return renewBroadcastDeliveryLease(args, options);
    case "dashboard_overview":
      return dashboardOverview(args, options);
    case "filter_contacts_by_tags":
      return filterContactsByTags(args, options);
    case "search_conversations_by_message":
      return searchConversationsByMessage(args, options);
    case "replace_flow_graph":
      return replaceFlowGraph(args, options);
    case "list_timed_out_flow_runs":
      return listTimedOutFlowRuns(args);
    default:
      return null;
  }
}