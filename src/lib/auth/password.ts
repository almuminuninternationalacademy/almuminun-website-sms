import { randomBytes } from "crypto";

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";
const ALL = UPPER + LOWER + DIGITS;

/**
 * Generates a cryptographically secure temporary password guaranteed to meet
 * the portal password policy (min 8 chars, >= 1 uppercase, >= 1 digit),
 * avoiding visually ambiguous characters (0/O, 1/l/I).
 */
export function generateTemporaryPassword(length = 12): string {
  const safeLen = Math.max(8, length);
  const bytes = randomBytes(safeLen);

  const chars: string[] = [
    UPPER[bytes[0] % UPPER.length],
    LOWER[bytes[1] % LOWER.length],
    DIGITS[bytes[2] % DIGITS.length],
  ];

  for (let i = 3; i < safeLen; i += 1) {
    chars.push(ALL[bytes[i] % ALL.length]);
  }

  // Fisher-Yates shuffle using remaining randomness
  const shuffleBytes = randomBytes(chars.length);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}
