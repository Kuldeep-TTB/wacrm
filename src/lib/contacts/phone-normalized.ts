import { normalizePhone } from "@/lib/whatsapp/phone-utils";

/** Digits-only form stored in `wa_contacts.phone_normalized`. */
export function phoneNormalizedFromPhone(phone: unknown): string | null {
  if (typeof phone !== "string" || !phone) return null;
  const digits = normalizePhone(phone);
  return digits.length > 0 ? digits : null;
}

/** Copy `phone` → `phone_normalized` on a contact write payload. */
export function withPhoneNormalized<T extends Record<string, unknown>>(
  row: T,
): T {
  if (!Object.prototype.hasOwnProperty.call(row, "phone")) return row;
  return {
    ...row,
    phone_normalized: phoneNormalizedFromPhone(row.phone),
  };
}
