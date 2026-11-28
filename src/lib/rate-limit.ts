/**
 * Fixed-window rate limiter.
 *
 * The in-memory implementation is correct for a single server process. When CLIMENTO runs on more than
 * one instance (or serverless), swap in a shared store (e.g. Redis) behind the same RateLimiter interface.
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
} as const satisfies Record<string, Omit<RateLimitOptions, "now">>;

export function createMemoryRateLimiter(options: RateLimitOptions): RateLimiter {
  const { limit, windowMs } = options;
  const now = options.now ?? Date.now;
  const buckets = new Map<string, Bucket>();

  function sweep(current: number): void {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= current) buckets.delete(key);
    }
  }

  return {
    consume(key: string): RateLimitResult {
      const current = now();
      if (buckets.size > 10_000) sweep(current);

      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= current) {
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
