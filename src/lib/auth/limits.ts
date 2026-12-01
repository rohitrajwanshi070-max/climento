import { RateLimitedError } from "@/lib/errors";
import { createMemoryRateLimiter, RATE_LIMIT_PRESETS, type RateLimiter } from "@/lib/rate-limit";

export type LimiterName = "loginIp" | "loginEmail" | "register" | "passwordReset" | "verificationEmail" | "account" | "message";

const CONFIG: Record<LimiterName, { limit: number; windowMs: number }> = {
  loginIp: { limit: 20, windowMs: 15 * 60 * 1000 },
  loginEmail: { limit: 10, windowMs: 15 * 60 * 1000 },
  register: RATE_LIMIT_PRESETS.register,
  passwordReset: RATE_LIMIT_PRESETS.passwordReset,
  verificationEmail: { limit: 5, windowMs: 60 * 60 * 1000 },
  account: { limit: 20, windowMs: 60 * 60 * 1000 },
  message: { limit: 60, windowMs: 10 * 60 * 1000 },
};

// One set of counters per server process (also survives hot reloads in development).
// With more than one server instance, replace these with a shared store such as Redis.
const globalStore = globalThis as unknown as { __climentoLimiters?: Partial<Record<LimiterName, RateLimiter>> };
const limiters = (globalStore.__climentoLimiters ??= {});

/** Throws RateLimitedError when `key` has used up its allowance for this limiter. */
export function enforceRateLimit(name: LimiterName, key: string): void {
  const limiter = (limiters[name] ??= createMemoryRateLimiter(CONFIG[name]));
  const result = limiter.consume(key);
  if (!result.allowed) throw new RateLimitedError(result.retryAfterSeconds);
}
