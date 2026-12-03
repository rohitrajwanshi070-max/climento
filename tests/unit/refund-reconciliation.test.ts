import { describe, expect, it } from "vitest";
import { canApplyBookingRefund, canReserveRefundAmount, isBookingFullyRefunded } from "@/lib/refund-reconciliation";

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
  const base = { capturedAmount: "1250.50", amountRefunded: "25.00", reservedAmount: "10.00" };
  it("permits a partial refund within the exact unreserved balance", () => expect(canReserveRefundAmount({ ...base, requestedAmount: "500.25" })).toBe(true));
  it("permits an exact refund of the remaining available amount", () => expect(canReserveRefundAmount({ ...base, requestedAmount: "1215.50" })).toBe(true));
  it("rejects an amount exceeding the remaining balance by one paisa", () => expect(canReserveRefundAmount({ ...base, requestedAmount: "1215.51" })).toBe(false));
  it("rejects zero, negative and malformed amounts", () => {
    expect(canReserveRefundAmount({ ...base, requestedAmount: "0.00" })).toBe(false);
    expect(canReserveRefundAmount({ ...base, requestedAmount: "-1.00" })).toBe(false);
    expect(canReserveRefundAmount({ ...base, requestedAmount: "1.001" })).toBe(false);
  });
});
