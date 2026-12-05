import { describe, expect, it } from "vitest";
import { matchesRazorpaySubscriptionCharge } from "@/lib/razorpay-subscription-charge";

const valid = {
  subscriptionId: "sub_123",
  expectedAmountPaise: 149900n,
  payment: { id: "pay_123", subscription_id: "sub_123", status: "captured", currency: "INR", amount: 149900 },
};

describe("Razorpay recurring charge reconciliation", () => {
  it("accepts an exact captured INR charge for the linked subscription", () => {
    expect(matchesRazorpaySubscriptionCharge(valid)).toBe(true);
  });
  it("rejects cross-subscription, non-captured and non-INR charges", () => {
    expect(matchesRazorpaySubscriptionCharge({ ...valid, payment: { ...valid.payment, subscription_id: "sub_other" } })).toBe(false);
    expect(matchesRazorpaySubscriptionCharge({ ...valid, payment: { ...valid.payment, status: "authorized" } })).toBe(false);
    expect(matchesRazorpaySubscriptionCharge({ ...valid, payment: { ...valid.payment, currency: "USD" } })).toBe(false);
  });
  it("rejects amount mismatches and unsafe values", () => {
    expect(matchesRazorpaySubscriptionCharge({ ...valid, payment: { ...valid.payment, amount: 149899 } })).toBe(false);
    for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN]) {
      expect(matchesRazorpaySubscriptionCharge({ ...valid, payment: { ...valid.payment, amount } })).toBe(false);
    }
    expect(matchesRazorpaySubscriptionCharge({ ...valid, expectedAmountPaise: 0n })).toBe(false);
  });
  it("rejects absent or incomplete gateway entities", () => {
    expect(matchesRazorpaySubscriptionCharge({ ...valid, payment: null })).toBe(false);
    expect(matchesRazorpaySubscriptionCharge({ ...valid, payment: { id: "pay_123" } })).toBe(false);
  });
});
