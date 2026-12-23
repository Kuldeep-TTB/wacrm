"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchAllPages } from "@/lib/supabase/paged-query";
import { applyUnreadChange, type UnreadChange } from "@/lib/inbox/unread-set";
import { useAuth } from "@/hooks/use-auth";
import { subscribeWaChanges } from "@/lib/realtime/wa-socket";

/**
 * Count of conversations with at least one unread inbound message for
 * the current user. Used by the sidebar to surface a green dot on the
 * Inbox nav entry when the user is elsewhere in the app.
 *
 * Lives on its own socket subscription (distinct from the inbox page's
 * "inbox-realtime") so both can coexist without sharing state.
 */
export function useTotalUnread(): number {
  const { accountId } = useAuth();
  const [total, setTotal] = useState(0);

  const unreadIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!accountId) return;
    const supabase = createClient();
    let cancelled = false;

    (async () => {
      let rows: { id: string }[];
      try {
        rows = await fetchAllPages<{ id: string }>((from, to) =>
          supabase
            .from("conversations")
            .select("id")
            .gt("unread_count", 0)
            .order("id")
            .range(from, to),
        );
      } catch {
        return;
      }
      if (cancelled) return;
      const unreadIds = unreadIdsRef.current;
      for (const row of rows) unreadIds.add(row.id);
      setTotal(unreadIds.size);
    })();

    const unsub = subscribeWaChanges(accountId, (payload) => {
      if (payload.table !== "conversations") return;
      const unreadIds = unreadIdsRef.current;
      applyUnreadChange(unreadIds, {
        eventType: payload.eventType,
        new: payload.new,
        old: payload.old,
      } as UnreadChange);
      setTotal(unreadIds.size);
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [accountId]);

  return accountId ? total : 0;
}