import type { Server } from "socket.io";

declare global {
  // eslint-disable-next-line no-var
  var __wa_io: Server | undefined;
}

export type WaChangeEventType = "INSERT" | "UPDATE" | "DELETE";

export function getIO(): Server | null {
  return globalThis.__wa_io ?? null;
}

export function emitAccountEvent(
  accountId: string,
  event: string,
  payload: unknown,
): void {
  getIO()?.to(`account:${accountId}`).emit(event, payload);
}

export function emitWaChange(
  accountId: string,
  table: string,
  eventType: WaChangeEventType,
  row: unknown,
  old?: unknown,
): void {
  const newRow = eventType === "DELETE" ? {} : row;
  const oldRow =
    old !== undefined ? old : eventType === "DELETE" ? row : {};
  emitAccountEvent(accountId, "wa:change", {
    table,
    eventType,
    new: newRow,
    old: oldRow,
  });
}