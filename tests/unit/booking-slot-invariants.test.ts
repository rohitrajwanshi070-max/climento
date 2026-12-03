import { describe, expect, it } from "vitest";
import {
  BOOKING_STATUSES,
  BOOKING_TRANSITIONS,
  SLOT_HOLDING_STATUSES,
  holdsSlot,
  isTerminalStatus,
} from "@/constants/booking";

describe("booking calendar invariants", () => {
  it("reserves calendar time only for accepted, confirmed and active work", () => {
    const expected = ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"];
    expect([...SLOT_HOLDING_STATUSES].sort()).toEqual(expected.sort());
    for (const status of BOOKING_STATUSES) {
      expect(holdsSlot(status)).toBe(expected.includes(status));
    }
  });

  it("does not release a slot while a booking can still occupy the service window", () => {
    for (const status of ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] as const) {
      expect(holdsSlot(status)).toBe(true);
      expect(isTerminalStatus(status)).toBe(false);
    }
    for (const status of ["PENDING", "REJECTED", "COMPLETED", "CANCELLED", "REFUNDED"] as const) {
      expect(holdsSlot(status)).toBe(false);
    }
  });

  it("keeps every declared transition within the known status set", () => {
    const known = new Set<string>(BOOKING_STATUSES);
    for (const [from, targets] of Object.entries(BOOKING_TRANSITIONS)) {
      expect(known.has(from)).toBe(true);
      for (const target of targets) {
        expect(known.has(target)).toBe(true);
        expect(target).not.toBe(from);
      }
    }
  });

  it("does not let a terminal booking transition back into an active workflow", () => {
    for (const status of BOOKING_STATUSES) {
      if (!isTerminalStatus(status)) continue;
      for (const next of BOOKING_STATUSES) {
        expect(BOOKING_TRANSITIONS[status].includes(next)).toBe(false);
      }
    }
  });
});
