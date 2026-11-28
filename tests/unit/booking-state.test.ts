import { describe, expect, it } from "vitest";
import {
  assertTransition,
  BOOKING_STATUSES,
  BOOKING_TRANSITIONS,
  canTransition,
  holdsSlot,
  isTerminalStatus,
} from "@/constants/booking";

describe("booking state machine", () => {
  it("follows the happy path", () => {
    const path = ["PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED"] as const;
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i]!, path[i + 1]!)).toBe(true);
    }
  });

  it("does not let a booking skip payment confirmation", () => {
    expect(canTransition("PENDING", "CONFIRMED")).toBe(false);
    expect(canTransition("ACCEPTED", "IN_PROGRESS")).toBe(false);
  });

  it("routes cancellations and disputes through the refund states", () => {
    expect(canTransition("CONFIRMED", "CANCELLED")).toBe(true);
    expect(canTransition("CANCELLED", "REFUND_PENDING")).toBe(true);
    expect(canTransition("REFUND_PENDING", "REFUNDED")).toBe(true);
    expect(canTransition("DISPUTED", "REFUND_PENDING")).toBe(true);
    expect(canTransition("REFUNDED", "PENDING")).toBe(false);
  });

  it("treats rejected and refunded bookings as final", () => {
    expect(isTerminalStatus("REJECTED")).toBe(true);
    expect(isTerminalStatus("REFUNDED")).toBe(true);
    expect(isTerminalStatus("PENDING")).toBe(false);
  });

  it("only references known statuses and never loops back to itself", () => {
    for (const from of BOOKING_STATUSES) {
      for (const to of BOOKING_TRANSITIONS[from]) {
        expect(BOOKING_STATUSES.includes(to)).toBe(true);
        expect(to).not.toBe(from);
      }
    }
  });

  it("holds the time slot from ACCEPTED until the job ends", () => {
    expect(holdsSlot("PENDING")).toBe(false);
    expect(holdsSlot("ACCEPTED")).toBe(true);
    expect(holdsSlot("CONFIRMED")).toBe(true);
    expect(holdsSlot("IN_PROGRESS")).toBe(true);
    expect(holdsSlot("COMPLETED")).toBe(false);
  });

  it("throws on an illegal transition", () => {
    expect(() => assertTransition("COMPLETED", "PENDING")).toThrow();
    expect(() => assertTransition("PENDING", "ACCEPTED")).not.toThrow();
  });
});
