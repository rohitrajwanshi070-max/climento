import { describe, expect, it } from "vitest";
import { getBookingPaymentPlan } from "@/lib/booking-payment";

describe("booking payment plan", () => {
  const amounts = { totalAmount: 100000n, depositAmount: 30000n };

  it("collects only the outstanding deposit for an accepted booking", () => {
    expect(getBookingPaymentPlan({ status: "ACCEPTED", ...amounts, amountPaid: 0n }))
      .toEqual({ kind: "DEPOSIT", amount: 30000n });
    expect(getBookingPaymentPlan({ status: "ACCEPTED", ...amounts, amountPaid: 10000n }))
      .toEqual({ kind: "DEPOSIT", amount: 20000n });
  });

  it("collects the remaining package balance only after deposit confirmation", () => {
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 30000n }))
      .toEqual({ kind: "BALANCE", amount: 70000n });
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 55000n }))
      .toEqual({ kind: "BALANCE", amount: 45000n });
  });

  it("does not allow balance collection before the deposit is fully paid", () => {
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 20000n })).toBeNull();
  });

  it("does not create a payment when the due amount is zero or booking is not payable", () => {
    expect(getBookingPaymentPlan({ status: "ACCEPTED", ...amounts, amountPaid: 30000n })).toBeNull();
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 100000n })).toBeNull();
    expect(getBookingPaymentPlan({ status: "CANCELLED", ...amounts, amountPaid: 0n })).toBeNull();
  });

  it("rejects inconsistent or overpaid money snapshots", () => {
    expect(getBookingPaymentPlan({ status: "ACCEPTED", totalAmount: 10000n, depositAmount: 12000n, amountPaid: 0n })).toBeNull();
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 110000n })).toBeNull();
  });
});
