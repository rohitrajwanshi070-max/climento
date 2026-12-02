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

  it("evicts the oldest active key when the bucket cap is reached", () => {
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 60_000, maxBuckets: 2, now: () => 100 });
    expect(limiter.consume("first").allowed).toBe(true);
    expect(limiter.consume("second").allowed).toBe(true);
    expect(limiter.consume("third").allowed).toBe(true);

    // The oldest key was evicted to make room; a new attempt gets a fresh bucket.
    expect(limiter.consume("first").allowed).toBe(true);
  });

  it("sweeps expired buckets before evicting active keys", () => {
    let now = 0;
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 10, maxBuckets: 2, now: () => now });
    limiter.consume("first");
    limiter.consume("second");
    now = 10;

    expect(limiter.consume("third").allowed).toBe(true);
    expect(limiter.consume("first").allowed).toBe(true);
  });

  it("rejects invalid limits, windows, bucket caps and empty keys", () => {
    expect(() => createMemoryRateLimiter({ limit: 0, windowMs: 100 })).toThrow(RangeError);
    expect(() => createMemoryRateLimiter({ limit: 1, windowMs: 0 })).toThrow(RangeError);
    expect(() => createMemoryRateLimiter({ limit: 1, windowMs: 100, maxBuckets: 0 })).toThrow(RangeError);

    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 100 });
    expect(() => limiter.consume("")).toThrow(TypeError);
  });
});
