"use client";

import { io, type Socket } from "socket.io-client";

import { getStoredToken } from "@/lib/auth/token-storage";

import type { WaChangeEventType } from "./emit";

export type WaChangePayload = {
  table: string;
  eventType: WaChangeEventType;
  new: unknown;
  old?: unknown;
};

type ConnectionListener = (connected: boolean) => void;

let socket: Socket | null = null;
let subscriberCount = 0;
const subscribedAccounts = new Set<string>();
const changeListeners = new Set<(payload: WaChangePayload) => void>();
const connectionListeners = new Set<ConnectionListener>();

function notifyConnection(connected: boolean): void {
  for (const fn of connectionListeners) {
    fn(connected);
  }
}

function ensureSocket(): Socket {
  if (socket) return socket;

  const token = getStoredToken();
  socket = io(window.location.origin, {
    path: "/socket.io",
    auth: { token: token ?? undefined },
    transports: ["websocket", "polling"],
  });

  socket.on("connect", () => {
    notifyConnection(true);
    for (const accountId of subscribedAccounts) {
      socket?.emit("wa:subscribe", { accountId });
    }
  });

  socket.on("disconnect", () => {
    notifyConnection(false);
  });

  socket.on("wa:change", (payload: WaChangePayload) => {
    for (const fn of changeListeners) {
      fn(payload);
    }
  });

  if (socket.connected) {
    notifyConnection(true);
  }

  return socket;
}

function releaseSocketIfIdle(): void {
  if (subscriberCount > 0 || connectionListeners.size > 0) return;
  if (socket) {
    socket.disconnect();
    socket.removeAllListeners();
    socket = null;
    subscribedAccounts.clear();
    notifyConnection(false);
  }
}

/** Subscribe to account-scoped `wa:change` events. Returns an unsubscribe fn. */
export function subscribeWaChanges(
  accountId: string | null | undefined,
  onChange: (payload: WaChangePayload) => void,
): () => void {
  if (!accountId) return () => {};

  ensureSocket();
  subscribedAccounts.add(accountId);
  changeListeners.add(onChange);
  subscriberCount += 1;

  if (socket?.connected) {
    socket.emit("wa:subscribe", { accountId });
  }

  return () => {
    changeListeners.delete(onChange);
    subscriberCount = Math.max(0, subscriberCount - 1);
    if (subscriberCount === 0) {
      releaseSocketIfIdle();
    }
  };
}

export function subscribeSocketConnection(
  listener: ConnectionListener,
): () => void {
  ensureSocket();
  connectionListeners.add(listener);
  listener(socket?.connected ?? false);

  return () => {
    connectionListeners.delete(listener);
    if (subscriberCount === 0 && connectionListeners.size === 0) {
      releaseSocketIfIdle();
    }
  };
}

export function isWaSocketConnected(): boolean {
  return socket?.connected ?? false;
}