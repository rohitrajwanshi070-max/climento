import { describe, expect, it } from "vitest";
import { canCaptureBookingPayment, getBookingPaymentPlan } from "@/lib/booking-payment";

describe("booking payment plan", () => {
  const amounts = { totalAmount: 100000n, depositAmount: 30000n };

  it("collects only the outstanding deposit for an accepted booking", () => {
    expect(getBookingPaymentPlan({ status: "ACCEPTED", ...amounts, amountPaid: 0n }))
      .toEqual({ kind: "DEPOSIT", amount: 30000n });
    expect(getBookingPaymentPlan({ status: "ACCEPTED", ...amounts, amountPaid: 10000n }))
      .toEqual({ kind: "DEPOSIT", amount: 20000n });
  });

  it("allows a confirmed booking to top up a deposit reduced by a processed refund", () => {
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 20000n }))
      .toEqual({ kind: "DEPOSIT", amount: 10000n });
  });

  it("collects the remaining package balance only after deposit confirmation", () => {
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 30000n }))
      .toEqual({ kind: "BALANCE", amount: 70000n });
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 55000n }))
      .toEqual({ kind: "BALANCE", amount: 45000n });
    expect(getBookingPaymentPlan({ status: "IN_PROGRESS", ...amounts, amountPaid: 55000n }))
      .toEqual({ kind: "BALANCE", amount: 45000n });
  });

  it("keeps the remaining balance payable after work has started", () => {
    expect(getBookingPaymentPlan({ status: "IN_PROGRESS", ...amounts, amountPaid: 30000n }))
      .toEqual({ kind: "BALANCE", amount: 70000n });
  });

  it("requires a confirmed booking with a refunded deposit shortfall to top up before balance collection", () => {
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 20000n }))
      .toEqual({ kind: "DEPOSIT", amount: 10000n });
    expect(getBookingPaymentPlan({ status: "CONFIRMED", ...amounts, amountPaid: 30000n }))
      .toEqual({ kind: "BALANCE", amount: 70000n });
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

describe("captured booking payment validation", () => {
  const booking = { totalAmount: 100000n, depositAmount: 30000n };

  it("accepts a deposit capture only up to the outstanding deposit", () => {
    expect(canCaptureBookingPayment({ kind: "DEPOSIT", status: "ACCEPTED", ...booking, amountPaid: 10000n, paymentAmount: 20000n })).toBe(true);
    expect(canCaptureBookingPayment({ kind: "DEPOSIT", status: "ACCEPTED", ...booking, amountPaid: 10000n, paymentAmount: 20001n })).toBe(false);
  });

  it("accepts a balance capture only after deposit confirmation", () => {
    expect(canCaptureBookingPayment({ kind: "BALANCE", status: "CONFIRMED", ...booking, amountPaid: 30000n, paymentAmount: 70000n })).toBe(true);
    expect(canCaptureBookingPayment({ kind: "BALANCE", status: "IN_PROGRESS", ...booking, amountPaid: 30000n, paymentAmount: 70000n })).toBe(true);
    expect(canCaptureBookingPayment({ kind: "BALANCE", status: "ACCEPTED", ...booking, amountPaid: 30000n, paymentAmount: 70000n })).toBe(false);
  });

  it("rejects captures for terminal bookings and any overpayment", () => {
    expect(canCaptureBookingPayment({ kind: "BALANCE", status: "CANCELLED", ...booking, amountPaid: 30000n, paymentAmount: 1000n })).toBe(false);
    expect(canCaptureBookingPayment({ kind: "BALANCE", status: "CONFIRMED", ...booking, amountPaid: 30000n, paymentAmount: 70001n })).toBe(false);
  });
});
