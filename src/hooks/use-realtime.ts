"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import type { Message, Conversation } from "@/types";
import {
  subscribeSocketConnection,
  subscribeWaChanges,
} from "@/lib/realtime/wa-socket";

export interface RealtimeEvent<T> {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: T;
  old: Partial<T>;
}

interface UseRealtimeOptions {
  channelName: string;
  accountId: string | null | undefined;
  onMessageEvent?: (event: RealtimeEvent<Message>) => void;
  onConversationEvent?: (event: RealtimeEvent<Conversation>) => void;
  enabled?: boolean;
}

export function useRealtime({
  channelName: _channelName,
  accountId,
  onMessageEvent,
  onConversationEvent,
  enabled = true,
}: UseRealtimeOptions) {
  const [isConnected, setIsConnected] = useState(false);

  const onMessageRef = useRef(onMessageEvent);
  const onConversationRef = useRef(onConversationEvent);
  useEffect(() => {
    onMessageRef.current = onMessageEvent;
    onConversationRef.current = onConversationEvent;
  });

  useEffect(() => {
    if (!enabled || !accountId) return;

    const unsubChange = subscribeWaChanges(accountId, (payload) => {
      if (payload.table === "messages") {
        onMessageRef.current?.({
          eventType: payload.eventType,
          new: payload.new as Message,
          old: (payload.old ?? {}) as Partial<Message>,
        });
      } else if (payload.table === "conversations") {
        onConversationRef.current?.({
          eventType: payload.eventType,
          new: payload.new as Conversation,
          old: (payload.old ?? {}) as Partial<Conversation>,
        });
      }
    });

    const unsubConn = subscribeSocketConnection(setIsConnected);

    return () => {
      unsubChange();
      unsubConn();
      setIsConnected(false);
    };
  }, [accountId, enabled]);

  const unsubscribe = useCallback(() => {
    setIsConnected(false);
  }, []);

  return { isConnected, unsubscribe };
}