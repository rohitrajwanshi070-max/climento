import { describe, expect, it } from "vitest";
import { isBookingStartInFuture } from "@/constants/booking";

describe("booking acceptance time window", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");
  it("allows an event that starts strictly after now", () => {
    expect(isBookingStartInFuture(new Date("2026-12-05T10:00:00.001Z"), now)).toBe(true);
  });
  it("rejects an event that has started or starts exactly now", () => {
    expect(isBookingStartInFuture(new Date("2026-12-05T09:59:59.999Z"), now)).toBe(false);
    expect(isBookingStartInFuture(now, now)).toBe(false);
  });
});
