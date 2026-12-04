import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("isolated CI rate-limit adapter", () => {
  it("uses bounded process-local counters only when CI explicitly opts in", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CI", "true");
    vi.stubEnv("CI_RATE_LIMIT_STORE", "memory");
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/climento_test");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { enforceSharedRateLimit } = await import("@/lib/auth/limits");
    const { RateLimitedError } = await import("@/lib/errors");

    for (let attempt = 0; attempt < 20; attempt += 1) {
      await expect(enforceSharedRateLimit("account", "ci-isolated-account")).resolves.toBeUndefined();
    }
    await expect(enforceSharedRateLimit("account", "ci-isolated-account")).rejects.toBeInstanceOf(RateLimitedError);
  });

  it("never falls back to process-local counters in production without the explicit CI adapter", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CI", "true");
    vi.stubEnv("CI_RATE_LIMIT_STORE", "");
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/climento_test");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { enforceSharedRateLimit } = await import("@/lib/auth/limits");

    await expect(enforceSharedRateLimit("account", "production-no-redis"))
      .rejects.toThrow("Shared rate limiting is unavailable");
  });
});
