import { describe, expect, it } from "vitest";
import { evaluateBookingAbuse } from "@/lib/booking-abuse";

describe("booking abuse guard", () => {
  const base = { customerUserId: "customer", providerUserId: "provider", recentPendingRequests: 0, duplicateActiveSlot: false };
  it("blocks owners and active members from booking their own agency", () => {
    expect(evaluateBookingAbuse({ ...base, isSelfBooking: true }).signals).toContain("SELF_BOOKING");
    expect(evaluateBookingAbuse({ ...base, customerUserId: "provider" }).blocked).toBe(true);
  });
  it("blocks burst requests and duplicate active slots", () => {
    expect(evaluateBookingAbuse({ ...base, recentPendingRequests: 8 }).signals).toContain("BURST_REQUESTS");
    expect(evaluateBookingAbuse({ ...base, duplicateActiveSlot: true }).signals).toContain("DUPLICATE_SLOT");
  });
  it("allows a normal booking request", () => {
    expect(evaluateBookingAbuse(base)).toEqual({ blocked: false, signals: [] });
  });
});
