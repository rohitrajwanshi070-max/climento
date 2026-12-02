import { describe, expect, it } from "vitest";
import { isBookingFullyRefunded } from "@/lib/refund-reconciliation";

describe("isBookingFullyRefunded", () => {
  it("requires every captured deposit and balance payment to be fully refunded", () => {
    expect(isBookingFullyRefunded({
      capturedPayments: [
        { amount: 30000n, amountRefunded: 30000n },
        { amount: 70000n, amountRefunded: 70000n },
      ],
      pendingRefundCount: 0,
    })).toBe(true);
  });

  it("does not mark the booking refunded when only one of multiple payments is refunded", () => {
    expect(isBookingFullyRefunded({
      capturedPayments: [
        { amount: 30000n, amountRefunded: 30000n },
        { amount: 70000n, amountRefunded: 0n },
      ],
      pendingRefundCount: 0,
    })).toBe(false);
  });

  it("waits for all pending gateway refunds to finish", () => {
    expect(isBookingFullyRefunded({
      capturedPayments: [{ amount: 100000n, amountRefunded: 100000n }],
      pendingRefundCount: 1,
    })).toBe(false);
  });

  it("does not treat an empty captured-payment set as a completed refund", () => {
    expect(isBookingFullyRefunded({ capturedPayments: [], pendingRefundCount: 0 })).toBe(false);
  });

  it("does not treat an over-refund as a fully refunded booking", () => {
    expect(isBookingFullyRefunded({
      capturedPayments: [{ amount: 10000n, amountRefunded: 10001n }],
      pendingRefundCount: 0,
    })).toBe(false);
  });
});
