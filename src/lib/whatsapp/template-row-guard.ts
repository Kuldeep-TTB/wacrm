/**
 * Minimal shape check for a `message_templates` row.
 *
 * Untyped DB clients return loose objects, so routes used to cast with
 * `as MessageTemplate`. That cast is a lie — a row from sync, a webhook
 * race, or a malformed insert can land without the fields the
 * send-builder needs.
 *
 * Catch it at the boundary: assert the few fields the send path
 * actually requires and fail fast with a specific message naming the
 * row id.
 *
 * `user_id` may be a string (legacy UUID) or a number (TinyTyke MySQL
 * `users.id`) — both are valid after the MySQL migration.
 */

import type { MessageTemplate } from '@/types';

function isUserId(value: unknown): value is string | number {
  if (typeof value === 'string') return value.length > 0;
  return typeof value === 'number' && Number.isFinite(value);
}

export function isMessageTemplate(row: unknown): row is MessageTemplate {
  if (!row || typeof row !== 'object') return false;
  const r = row as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    isUserId(r.user_id) &&
    typeof r.name === 'string' &&
    typeof r.body_text === 'string'
  );
}

/**
 * Convenience wrapper for routes — narrows or throws a descriptive
 * Error the route can render as a 500 with the row id mentioned.
 */
export function assertMessageTemplate(
  row: unknown,
  context: string,
): MessageTemplate {
  if (!isMessageTemplate(row)) {
    const id =
      row && typeof row === 'object' && 'id' in row
        ? String((row as { id: unknown }).id)
        : '(unknown id)';
    throw new Error(
      `Malformed message_templates row ${id} in ${context} — missing required fields (id, user_id, name, body_text).`,
    );
  }
  return row;
}
