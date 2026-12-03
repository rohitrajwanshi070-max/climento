import { describe, expect, it } from "vitest";
import { evaluatePayoutEligibility, matchesBookingCompletionAllocation } from "@/lib/payout-eligibility";

const valid = {
  grossAmount: "25000.00",
  commissionAmount: "2500.00",
  capturedNetAmount: "25000.00",
  hasVerifiedDestination: true,
  hasValidCompletionAllocation: true,
  hasOpenDispute: false,
  hasPendingRefund: false,
};

describe("evaluatePayoutEligibility", () => {
  it("marks fully paid allocations with verified destinations as ready for review", () => {
    expect(evaluatePayoutEligibility(valid)).toEqual({
      eligible: true,
      reason: null,
      netAmount: "22500.00",
    });
  });

  it("blocks bookings whose captured amount is short after refunds", () => {
    expect(evaluatePayoutEligibility({ ...valid, capturedNetAmount: "24999.99" })).toMatchObject({
      eligible: false,
      reason: "Full booking payment is not currently captured after refunds.",
    });
  });

  it("blocks partner payable while a booking dispute is active or resolved for the customer", () => {
    expect(evaluatePayoutEligibility({ ...valid, hasOpenDispute: true })).toMatchObject({
      eligible: false,
      reason: "An active dispute or a customer-favour resolution places this partner payable on hold until the financial outcome is reconciled.",
    });
  });

  it("blocks partner payable while a refund is pending or processing", () => {
    expect(evaluatePayoutEligibility({ ...valid, hasPendingRefund: true })).toMatchObject({
      eligible: false,
      reason: "A pending or processing refund places this partner payable on hold.",
    });
  });

  it("blocks missing verified payout destinations", () => {
    expect(evaluatePayoutEligibility({ ...valid, hasVerifiedDestination: false })).toMatchObject({
      eligible: false,
      reason: "A verified payout destination is required.",
    });
  });

  it("blocks invalid financial allocations", () => {
    expect(evaluatePayoutEligibility({ ...valid, commissionAmount: "25000.01" })).toMatchObject({
      eligible: false,
      reason: "Booking financial allocation needs review.",
      netAmount: "0.00",
    });
  });

  it("blocks zero partner payable", () => {
    expect(evaluatePayoutEligibility({ ...valid, commissionAmount: "25000.00" })).toMatchObject({
      eligible: false,
      reason: "No positive partner payable remains for this booking.",
      netAmount: "0.00",
    });
  });
});


describe("booking completion ledger allocation", () => {
  const allocation = {
    totalAmount: "25000.00",
    commissionAmount: "2500.00",
    entries: [
      { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "DEBIT" as const, amount: "25000.00" },
      { accountCode: "PLATFORM_COMMISSION_REVENUE", direction: "CREDIT" as const, amount: "2500.00" },
      { accountCode: "SERVICE_PARTNER_PAYABLE", direction: "CREDIT" as const, amount: "22500.00" },
    ],
  };

  it("accepts the exact balanced completion allocation", () => {
    expect(matchesBookingCompletionAllocation(allocation)).toBe(true);
  });

  it("rejects missing, duplicate, misdirected or mismatched ledger entries", () => {
    expect(matchesBookingCompletionAllocation({ ...allocation, entries: allocation.entries.slice(0, 2) })).toBe(false);
    expect(matchesBookingCompletionAllocation({ ...allocation, entries: [...allocation.entries, allocation.entries[2]!] })).toBe(false);
    expect(matchesBookingCompletionAllocation({ ...allocation, entries: allocation.entries.map((entry) => entry.accountCode === "SERVICE_PARTNER_PAYABLE" ? { ...entry, amount: "22499.99" } : entry) })).toBe(false);
  });

  it("accepts valid allocations when a zero-value side is omitted", () => {
    expect(matchesBookingCompletionAllocation({
      totalAmount: "100.00",
      commissionAmount: "0.00",
      entries: [
        { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "DEBIT", amount: "100.00" },
        { accountCode: "SERVICE_PARTNER_PAYABLE", direction: "CREDIT", amount: "100.00" },
      ],
    })).toBe(true);
    expect(matchesBookingCompletionAllocation({
      totalAmount: "100.00",
      commissionAmount: "100.00",
      entries: [
        { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "DEBIT", amount: "100.00" },
        { accountCode: "PLATFORM_COMMISSION_REVENUE", direction: "CREDIT", amount: "100.00" },
      ],
    })).toBe(true);
  });

  it("blocks payout readiness when the allocation ledger is missing", () => {
    expect(evaluatePayoutEligibility({ ...valid, hasValidCompletionAllocation: false })).toMatchObject({
      eligible: false,
      reason: "Booking completion ledger allocation is missing or inconsistent.",
    });
  });
});
