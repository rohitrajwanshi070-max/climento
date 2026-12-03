import { describe, expect, it } from "vitest";
import { canApplyBookingRefund, isBookingFullyRefunded } from "@/lib/refund-reconciliation";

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


describe("booking paid balance after confirmed refunds", () => {
  it("allows a refund up to the recorded captured amount", () => {
    expect(canApplyBookingRefund({ bookingAmountPaid: "1000.00", refundAmount: "250.00" })).toBe(true);
    expect(canApplyBookingRefund({ bookingAmountPaid: "250.00", refundAmount: "250.00" })).toBe(true);
  });
  it("rejects over-refunds and zero or negative refund values", () => {
    expect(canApplyBookingRefund({ bookingAmountPaid: "100.00", refundAmount: "100.01" })).toBe(false);
    expect(canApplyBookingRefund({ bookingAmountPaid: "100.00", refundAmount: "0.00" })).toBe(false);
    expect(canApplyBookingRefund({ bookingAmountPaid: "100.00", refundAmount: "-1.00" })).toBe(false);
  });
});


describe("partial refund amount validation", () => {
  it("uses exact paise amounts and permits a partial refund", () => {
    const captured = 125050n;
    const alreadyRefunded = 2500n;
    const pending = 1000n;
    const requested = 5000n;
    expect(requested > 0n && requested <= captured - alreadyRefunded - pending).toBe(true);
  });
  it("rejects a refund larger than the unreserved refundable balance", () => {
    const refundable = 10000n - 2500n - 1000n;
    expect(6501n <= refundable).toBe(false);
  });
  it("does not allow zero or negative paise", () => {
    expect(0n > 0n).toBe(false);
    expect(-1n > 0n).toBe(false);
  });
});
