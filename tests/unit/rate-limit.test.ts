import { describe, expect, it } from "vitest";
import { createMemoryRateLimiter } from "@/lib/rate-limit";

describe("memory rate limiter", () => {
  it("allows up to the limit then blocks with a retry hint", () => {
    let now = 1_000_000;
    const limiter = createMemoryRateLimiter({ limit: 3, windowMs: 60_000, now: () => now });
    expect(limiter.consume("ip:1").allowed).toBe(true);
    expect(limiter.consume("ip:1").allowed).toBe(true);
    const third = limiter.consume("ip:1");
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const blocked = limiter.consume("ip:1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);

    now += 30_000;
    expect(limiter.consume("ip:1").retryAfterSeconds).toBe(30);
  });

  it("tracks keys independently and resets after the window", () => {
    let now = 0;
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 1000, now: () => now });
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(false);
    expect(limiter.consume("b").allowed).toBe(true);
    now = 1000;
    expect(limiter.consume("a").allowed).toBe(true);
  });
});
