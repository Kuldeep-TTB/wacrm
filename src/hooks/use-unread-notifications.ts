"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { unreadCountChange } from "@/lib/notifications/unread-count";
import type { Notification } from "@/types";
import { subscribeWaChanges } from "@/lib/realtime/wa-socket";

/**
 * Count of unread notifications for the current user. Used by the
 * sidebar to surface a badge on the Notifications nav entry.
 */
export function useUnreadNotifications(): number {
  const { accountId } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!accountId) return;
    const supabase = createClient();
    let cancelled = false;

    const loadCount = async () => {
      const { count: unreadCount, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("account_id", accountId)
        .is("read_at", null);
      if (cancelled || error) return;
      setCount(unreadCount ?? 0);
    };

    void loadCount();

    const unsub = subscribeWaChanges(accountId, (payload) => {
      if (payload.table !== "notifications") return;
      const change = unreadCountChange(
        {
          eventType: payload.eventType,
          new: payload.new as Partial<Notification>,
          old: payload.old as Partial<Notification>,
        },
        accountId,
      );
      if (change.kind === "refetch") {
        void loadCount();
      } else if (change.delta !== 0) {
        setCount((n) => Math.max(0, n + change.delta));
      }
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [accountId]);

  return accountId ? count : 0;
}