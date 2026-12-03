import "server-only";

import { requireEnv, getEnv } from "@/lib/env";

export interface SharedRateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

interface SharedRateLimitOptions {
  limit: number;
  windowMs: number;
  /** Stable, privacy-safe key such as "login:<ip-hash>". */
  key: string;
}

/**
 * Atomic fixed-window rate limiting backed by Upstash Redis REST.
 *
 * Unlike the in-process limiter, all application instances share the same
 * counter. The Lua script increments and sets the expiry as one operation.
 * This function deliberately fails closed in production if Redis is not
 * configured or cannot be reached; callers must return a safe 503 rather than
 * silently falling back to per-instance limits.
 */
export async function consumeSharedRateLimit(
  options: SharedRateLimitOptions,
): Promise<SharedRateLimitResult> {
  const { limit, windowMs, key } = options;

  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new RangeError("Rate limit must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(windowMs) || windowMs < 1) {
    throw new RangeError("Rate-limit window must be a positive safe integer.");
  }
  if (!key.trim() || key.length > 240) {
    throw new TypeError("Rate-limit key must contain 1–240 characters.");
  }

  const env = getEnv();
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    if (env.NODE_ENV === "production") {
      throw new Error("Shared rate limiting is unavailable: configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
    }
    throw new Error("Shared rate limiting requires Upstash Redis credentials.");
  }

  const script = [
    "local count = redis.call('INCR', KEYS[1])",
    "if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end",
    "local ttl = redis.call('PTTL', KEYS[1])",
    "return {count, ttl}",
  ].join("\n");

  const response = await fetch(url.replace(/\/$/, ""), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["EVAL", script, "1", `climento:rate:${key}`, String(windowMs)]),
    cache: "no-store",
    signal: AbortSignal.timeout(3_000),
  });

  if (!response.ok) {
    throw new Error(`Shared rate-limit store returned HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (
    !payload ||
    typeof payload !== "object" ||
    !("result" in payload) ||
    !Array.isArray(payload.result) ||
    payload.result.length !== 2
  ) {
    throw new Error("Shared rate-limit store returned an invalid response.");
  }

  const count = Number(payload.result[0]);
  const ttlMs = Number(payload.result[1]);
  if (!Number.isSafeInteger(count) || count < 1 || !Number.isFinite(ttlMs) || ttlMs < 0) {
    throw new Error("Shared rate-limit store returned invalid counter values.");
  }

  const allowed = count <= limit;
  const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil(ttlMs / 1000));

  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt: Date.now() + ttlMs,
    retryAfterSeconds,
  };
}
