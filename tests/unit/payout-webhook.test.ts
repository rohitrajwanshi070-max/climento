import { describe, expect, it } from "vitest";
import {
  isValidRazorpayPayoutEntity,
  matchesRazorpayPayoutReservation,
  resolveRazorpayPayoutTransition,
  resolvePayoutCreateResponseStatus,
} from "@/lib/payout-webhook";

const validEntity = {
  id: "pout_123",
  status: "processed",
  amount: 125_000,
  currency: "INR",
  fund_account_id: "fa_123",
};

describe("RazorpayX payout webhook validation", () => {
  it("accepts only well-formed INR payout identities and positive safe-integer paise", () => {
    expect(isValidRazorpayPayoutEntity(validEntity)).toBe(true);
    expect(isValidRazorpayPayoutEntity({ ...validEntity, amount: 0 })).toBe(false);
    expect(isValidRazorpayPayoutEntity({ ...validEntity, amount: -1 })).toBe(false);
    expect(isValidRazorpayPayoutEntity({ ...validEntity, amount: 1.5 })).toBe(false);
    expect(isValidRazorpayPayoutEntity({ ...validEntity, amount: Number.MAX_SAFE_INTEGER + 1 })).toBe(false);
    expect(isValidRazorpayPayoutEntity({ ...validEntity, currency: "USD" })).toBe(false);
    expect(isValidRazorpayPayoutEntity({ ...validEntity, id: " pout_123" })).toBe(false);
    expect(isValidRazorpayPayoutEntity({ ...validEntity, fund_account_id: "" })).toBe(false);
    expect(isValidRazorpayPayoutEntity(undefined)).toBe(false);
  });

  it("matches the exact reserved amount, INR currency and verified fund-account reference", () => {
    const reservation = {
      gatewayAmountPaise: 125_000,
      gatewayCurrency: "INR",
      gatewayFundAccountId: "fa_123",
      reservedAmountPaise: 125_000n,
      reservedCurrency: "INR",
      reservedFundAccountId: "fa_123",
    };
    expect(matchesRazorpayPayoutReservation(reservation)).toBe(true);
    expect(matchesRazorpayPayoutReservation({ ...reservation, gatewayAmountPaise: 124_999 })).toBe(false);
    expect(matchesRazorpayPayoutReservation({ ...reservation, reservedCurrency: "USD" })).toBe(false);
    expect(matchesRazorpayPayoutReservation({ ...reservation, gatewayFundAccountId: "fa_other" })).toBe(false);
    expect(matchesRazorpayPayoutReservation({ ...reservation, reservedFundAccountId: null })).toBe(false);
  });
});

describe("RazorpayX payout webhook state transitions", () => {
  it("accepts only event names whose gateway status agrees with the event", () => {
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.queued", gatewayStatus: "queued", currentStatus: "PENDING" }))
      .toMatchObject({ nextStatus: "PROCESSING", duplicate: false });
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.processed", gatewayStatus: "failed", currentStatus: "PROCESSING" })).toBeNull();
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.unknown", gatewayStatus: "processed", currentStatus: "PROCESSING" })).toBeNull();
  });

  it("treats same terminal events as idempotent and rejects conflicting terminal regressions", () => {
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.processed", gatewayStatus: "processed", currentStatus: "PAID" }))
      .toMatchObject({ nextStatus: "PAID", duplicate: true });
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.failed", gatewayStatus: "failed", currentStatus: "FAILED" }))
      .toMatchObject({ nextStatus: "FAILED", duplicate: true });
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.failed", gatewayStatus: "failed", currentStatus: "PAID" })).toBeNull();
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.processed", gatewayStatus: "processed", currentStatus: "FAILED" })).toBeNull();
  });

  it("allows a verified reversal after payment but never lets later queued events regress it", () => {
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.reversed", gatewayStatus: "reversed", currentStatus: "PAID" }))
      .toMatchObject({ nextStatus: "ON_HOLD", reversalAfterPaid: true });
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.queued", gatewayStatus: "queued", currentStatus: "PAID" })).toBeNull();
    expect(resolveRazorpayPayoutTransition({ eventType: "payout.initiated", gatewayStatus: "processing", currentStatus: "ON_HOLD" })).toBeNull();
  });
});


describe("RazorpayX create-transfer response safety", () => {
  it("never treats a create-transfer response as final payment confirmation", () => {
    for (const status of ["queued", "processing", "pending", "initiated", "processed", "failed", "rejected"]) {
      expect(resolvePayoutCreateResponseStatus(status)).toBe("PROCESSING");
    }
  });

  it("holds unknown gateway statuses for manual reconciliation", () => {
    expect(resolvePayoutCreateResponseStatus("mystery")).toBeNull();
    expect(resolvePayoutCreateResponseStatus("")).toBeNull();
  });
});
