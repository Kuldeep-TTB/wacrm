import { NextResponse } from "next/server";

import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { decrypt } from "@/lib/whatsapp/encryption";
import { markInboundMessageRead } from "@/lib/whatsapp/meta-api";
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMITS,
} from "@/lib/rate-limit";
import { getT } from "@/lib/i18n/translate";

const t = getT("Api");

/**
 * POST /api/whatsapp/mark-read
 *
 * Body: { conversation_id: string }
 *
 * Marks the latest inbound Meta message in the conversation as read so
 * the customer sees blue double ticks. Best-effort — inbox unread
 * clearing must not depend on Meta succeeding.
 */
export async function POST(request: Request) {
  try {
    const { supabase, accountId, userId } = await requireRole("agent");

    const limit = checkRateLimit(`mark-read:${userId}`, RATE_LIMITS.react);
    if (!limit.success) return rateLimitResponse(limit);

    const body = (await request.json().catch(() => null)) as {
      conversation_id?: string;
    } | null;
    const conversationId = body?.conversation_id?.trim();
    if (!conversationId) {
      return NextResponse.json(
        { error: t("common.invalidJson") },
        { status: 400 },
      );
    }

    const { data: conversation, error: convErr } = await supabase
      .from("conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("account_id", accountId)
      .maybeSingle();
    if (convErr || !conversation) {
      return NextResponse.json(
        { error: t("common.notFound") },
        { status: 404 },
      );
    }

    const { data: recentInbound, error: msgErr } = await supabase
      .from("messages")
      .select("message_id")
      .eq("conversation_id", conversationId)
      .eq("sender_type", "customer")
      .order("created_at", { ascending: false })
      .limit(20);

    if (msgErr) {
      return NextResponse.json({ error: msgErr.message }, { status: 500 });
    }
    const wamid = (recentInbound ?? []).find(
      (row) => typeof row.message_id === "string" && row.message_id.length > 0,
    )?.message_id;
    if (typeof wamid !== "string" || !wamid) {
      return NextResponse.json({ ok: true, skipped: "no_inbound_wamid" });
    }

    const { data: config, error: cfgErr } = await supabase
      .from("whatsapp_config")
      .select("phone_number_id, access_token")
      .eq("account_id", accountId)
      .maybeSingle();
    if (cfgErr || !config?.phone_number_id || !config.access_token) {
      return NextResponse.json({ ok: true, skipped: "no_whatsapp_config" });
    }

    try {
      await markInboundMessageRead({
        phoneNumberId: config.phone_number_id,
        accessToken: decrypt(config.access_token),
        messageId: wamid,
      });
    } catch (err) {
      console.warn(
        "[mark-read] Meta mark-as-read failed:",
        err instanceof Error ? err.message : err,
      );
      return NextResponse.json({ ok: true, skipped: "meta_error" });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
