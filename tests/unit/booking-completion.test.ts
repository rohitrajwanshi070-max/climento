import { describe, expect, it } from "vitest";
import { canCompleteBooking } from "@/lib/booking-completion";

const valid = {
  status: "IN_PROGRESS",
  totalAmount: 250000n,
  netPaid: 250000n,
  hasActiveDispute: false,
  hasPendingRefund: false,
  commissionExists: false,
};

describe("canCompleteBooking", () => {
  it("allows a fully paid, undisputed booking to complete once", () => {
    expect(canCompleteBooking(valid)).toBe(true);
  });
  it.each([
    ["wrong status", { status: "CONFIRMED" }],
    ["underpaid", { netPaid: 249999n }],
    ["overpaid", { netPaid: 250001n }],
    ["active dispute", { hasActiveDispute: true }],
    ["pending refund", { hasPendingRefund: true }],
    ["commission already posted", { commissionExists: true }],
    ["zero total", { totalAmount: 0n, netPaid: 0n }],
  ])("blocks completion when %s", (_label, change) => {
    expect(canCompleteBooking({ ...valid, ...change })).toBe(false);
  });
});
