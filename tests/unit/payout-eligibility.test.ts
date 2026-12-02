import { describe, expect, it } from "vitest";
import { evaluatePayoutEligibility } from "@/lib/payout-eligibility";

const valid = {
  grossAmount: "25000.00",
  commissionAmount: "2500.00",
  capturedNetAmount: "25000.00",
  hasVerifiedDestination: true,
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
