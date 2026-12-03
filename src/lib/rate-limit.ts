/**
 * Fixed-window rate limiter.
 *
 * The in-memory implementation is suitable for a single server process only.
 * Its bucket count is bounded to prevent unbounded memory growth from high-cardinality
 * keys. Multi-instance deployments must use a shared atomic store (for example Redis
 * or a database-backed limiter) before relying on limits across instances.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Epoch milliseconds at which the current window ends. */
  resetAt: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  consume(key: string): RateLimitResult;
}

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  /** Maximum distinct keys retained by this limiter. Defaults to 20,000. */
  maxBuckets?: number;
  /** Injectable clock, for tests. */
  now?: () => number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export const RATE_LIMIT_PRESETS = {
  login: { limit: 5, windowMs: 15 * 60 * 1000 },
  register: { limit: 10, windowMs: 60 * 60 * 1000 },
  passwordReset: { limit: 5, windowMs: 60 * 60 * 1000 },
  api: { limit: 120, windowMs: 60 * 1000 },
} as const satisfies Record<string, Omit<RateLimitOptions, "now" | "maxBuckets">>;

export function createMemoryRateLimiter(options: RateLimitOptions): RateLimiter {
  const { limit, windowMs } = options;
  const maxBuckets = options.maxBuckets ?? 20_000;

  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new RangeError("Rate limit must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(windowMs) || windowMs < 1) {
    throw new RangeError("Rate-limit window must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(maxBuckets) || maxBuckets < 1) {
    throw new RangeError("Rate-limit maxBuckets must be a positive safe integer.");
  }

  const now = options.now ?? Date.now;
  const buckets = new Map<string, Bucket>();

  function sweepExpired(current: number): void {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= current) buckets.delete(key);
    }
  }

  function makeRoom(current: number): void {
    if (buckets.size < maxBuckets) return;
    sweepExpired(current);

    // Map preserves insertion order. Evict the oldest bucket if all retained
    // buckets are still active; this bounds memory under high-cardinality traffic.
    while (buckets.size >= maxBuckets) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  }

  return {
    consume(key: string): RateLimitResult {
      if (!key) throw new TypeError("Rate-limit key must not be empty.");

      const current = now();
      let bucket = buckets.get(key);

      if (!bucket || bucket.resetAt <= current) {
        if (bucket) buckets.delete(key);
        makeRoom(current);
        bucket = { count: 0, resetAt: current + windowMs };
        buckets.set(key, bucket);
      }

      const allowed = bucket.count < limit;
      if (allowed) bucket.count += 1;

      return {
        allowed,
        remaining: Math.max(0, limit - bucket.count),
        resetAt: bucket.resetAt,
        retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((bucket.resetAt - current) / 1000)),
      };
    },
  };
}
