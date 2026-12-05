import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  DATABASE_URL: process.env.DATABASE_URL,
  UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
};

async function loadLimiter() {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/climento_test");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
  return import("@/lib/shared-rate-limit");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.resetModules();
});

describe("shared Redis rate limiter", () => {
  it("sends one atomic Lua increment with a bounded expiry and returns the remaining quota", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ result: [2, 45_000] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { consumeSharedRateLimit } = await loadLimiter();

    const result = await consumeSharedRateLimit({ limit: 5, windowMs: 60_000, key: "login:hashed-value" });

    expect(result).toMatchObject({ allowed: true, limit: 5, remaining: 3, retryAfterSeconds: 0 });
    expect(result.resetAt).toBeGreaterThan(Date.now() - 1_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://redis.example.test");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    const command = JSON.parse(String(init.body)) as string[];
    expect(command[0]).toBe("EVAL");
    expect(command[2]).toBe("1");
    expect(command[3]).toBe("climento:rate:login:hashed-value");
    expect(command[4]).toBe("60000");
    expect(command[1]).toContain("redis.call('INCR'");
    expect(command[1]).toContain("redis.call('PEXPIRE'");
  });

  it("blocks over-limit requests and returns a positive retry delay", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ result: [4, 1_200] }), { status: 200 }),
    ));
    const { consumeSharedRateLimit } = await loadLimiter();

    await expect(consumeSharedRateLimit({ limit: 3, windowMs: 60_000, key: "account:hash" }))
      .resolves.toMatchObject({ allowed: false, remaining: 0, retryAfterSeconds: 2 });
  });

  it("rejects invalid limits, windows and keys before contacting Redis", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { consumeSharedRateLimit } = await loadLimiter();

    await expect(consumeSharedRateLimit({ limit: 0, windowMs: 100, key: "x" })).rejects.toThrow(RangeError);
    await expect(consumeSharedRateLimit({ limit: 1, windowMs: 0, key: "x" })).rejects.toThrow(RangeError);
    await expect(consumeSharedRateLimit({ limit: 1, windowMs: 100, key: " " })).rejects.toThrow(TypeError);
    await expect(consumeSharedRateLimit({ limit: 1, windowMs: 100, key: "x".repeat(241) })).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed on Redis HTTP errors and malformed counter responses", async () => {
    const { consumeSharedRateLimit } = await loadLimiter();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    await expect(consumeSharedRateLimit({ limit: 2, windowMs: 1000, key: "account:hash" })).rejects.toThrow("HTTP 503");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ result: ["not-a-counter", -1] }), { status: 200 }),
    ));
    await expect(consumeSharedRateLimit({ limit: 2, windowMs: 1000, key: "account:hash" })).rejects.toThrow("invalid counter values");
  });
  it("fails closed in production when shared Redis credentials are absent", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { consumeSharedRateLimit } = await loadLimiter();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");

    await expect(consumeSharedRateLimit({ limit: 5, windowMs: 60_000, key: "account:hashed-user" }))
      .rejects.toThrow("Shared rate limiting is unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed when the Redis request cannot connect", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network unavailable"));
    vi.stubGlobal("fetch", fetchMock);
    const { consumeSharedRateLimit } = await loadLimiter();

    await expect(consumeSharedRateLimit({ limit: 5, windowMs: 60_000, key: "account:hashed-user" }))
      .rejects.toThrow("network unavailable");
  });

});
