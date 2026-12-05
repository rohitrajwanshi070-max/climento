import { createHash } from "node:crypto";
import { RateLimitedError } from "@/lib/errors";
import { createMemoryRateLimiter, RATE_LIMIT_PRESETS, type RateLimiter } from "@/lib/rate-limit";
import { getEnv } from "@/lib/env";
import { consumeSharedRateLimit } from "@/lib/shared-rate-limit";

export type LimiterName = "loginIp" | "loginEmail" | "register" | "passwordReset" | "verificationEmail" | "account" | "message" | "messageHistory" | "messageRead" | "ablyToken";

const CONFIG: Record<LimiterName, { limit: number; windowMs: number }> = {
  loginIp: { limit: 20, windowMs: 15 * 60 * 1000 },
  loginEmail: { limit: 10, windowMs: 15 * 60 * 1000 },
  register: RATE_LIMIT_PRESETS.register,
  passwordReset: RATE_LIMIT_PRESETS.passwordReset,
  verificationEmail: { limit: 5, windowMs: 60 * 60 * 1000 },
  account: { limit: 20, windowMs: 60 * 60 * 1000 },
  message: { limit: 60, windowMs: 10 * 60 * 1000 },
  messageHistory: { limit: 120, windowMs: 10 * 60 * 1000 },
  messageRead: { limit: 90, windowMs: 10 * 60 * 1000 },
  ablyToken: { limit: 60, windowMs: 10 * 60 * 1000 },
};

// Local counters are retained for development only. Production auth limits must
// use the shared atomic store; a missing Redis configuration fails closed.
const globalStore = globalThis as unknown as { __climentoLimiters?: Partial<Record<LimiterName, RateLimiter>> };
const limiters = (globalStore.__climentoLimiters ??= {});

function privacySafeKey(name: LimiterName, value: string): string {
  const digest = createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
  return `${name}:${digest}`;
}

/** Synchronous local limiter retained for non-auth legacy callers. */
export function enforceRateLimit(name: LimiterName, key: string): void {
  const limiter = (limiters[name] ??= createMemoryRateLimiter(CONFIG[name]));
  const result = limiter.consume(key);
  if (!result.allowed) throw new RateLimitedError(result.retryAfterSeconds);
}

/** Shared, atomic auth limiter. Development may use memory without Redis; production never does. */
export async function enforceSharedRateLimit(name: LimiterName, key: string): Promise<void> {
  const env = getEnv();
  // CI may explicitly opt into a process-local adapter for disposable browser-test databases.
  // This switch is ignored unless GitHub Actions sets CI=true; production never falls back.
  const isolatedCiMemoryStore = process.env.CI === "true" && process.env.CI_RATE_LIMIT_STORE === "memory";
  if (isolatedCiMemoryStore || (env.NODE_ENV !== "production" && (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN))) {
    enforceRateLimit(name, key);
    return;
  }

  const result = await consumeSharedRateLimit({ ...CONFIG[name], key: privacySafeKey(name, key) });
  if (!result.allowed) throw new RateLimitedError(result.retryAfterSeconds);
}
