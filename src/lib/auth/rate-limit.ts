/**
 * Lightweight in-memory sliding-window rate limiter for server-side auth actions
 * (parent phone/email login and password-reset requests) to mitigate brute-force
 * and enumeration attempts without external infrastructure.
 */

interface RateLimitBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxAttempts = 8,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;

  const existing = buckets.get(key);
  const recent = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

  if (recent.length >= maxAttempts) {
    const oldest = recent[0] ?? now;
    const retryAfterMs = Math.max(1_000, oldest + windowMs - now);
    buckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1_000),
    };
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });

  return {
    allowed: true,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore(): void {
  buckets.clear();
}
