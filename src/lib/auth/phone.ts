/**
 * Pure utilities for Nigerian phone number normalization and parent login
 * identifier detection (email vs. Nigerian phone number).
 *
 * Canonical stored format: 11-digit local Nigerian format `0XXXXXXXXXX`
 * (e.g. `08031234567`), matching existing `profiles.phone` records.
 */

const NIGERIAN_LOCAL_REGEX = /^0([789][01]\d{8})$/;
const NIGERIAN_INTL_REGEX = /^(?:\+?234)0?([789][01]\d{8})$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalizes Nigerian mobile numbers (e.g. `08031234567`, `+2348031234567`,
 * `234 803 123 4567`, `+234-0803-123-4567`) to canonical `0XXXXXXXXXX`.
 * Returns `null` if the input is not a valid Nigerian mobile number.
 */
export function normalizeNigerianPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  const localMatch = cleaned.match(NIGERIAN_LOCAL_REGEX);
  if (localMatch) {
    return `0${localMatch[1]}`;
  }

  const intlMatch = cleaned.match(NIGERIAN_INTL_REGEX);
  if (intlMatch) {
    return `0${intlMatch[1]}`;
  }

  return null;
}

export type DetectedIdentifier =
  | { kind: "email"; value: string }
  | { kind: "phone"; value: string }
  | { kind: "invalid" };

/**
 * Auto-detects whether a parent identifier input is an email address or a
 * Nigerian phone number and normalizes it.
 */
export function detectParentIdentifier(raw: string): DetectedIdentifier {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: "invalid" };

  if (trimmed.includes("@")) {
    if (EMAIL_REGEX.test(trimmed)) {
      return { kind: "email", value: trimmed.toLowerCase() };
    }
    return { kind: "invalid" };
  }

  const normalizedPhone = normalizeNigerianPhone(trimmed);
  if (normalizedPhone) {
    return { kind: "phone", value: normalizedPhone };
  }

  return { kind: "invalid" };
}
