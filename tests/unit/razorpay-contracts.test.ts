import { describe, expect, it } from "vitest";
import { isValidRazorpayOrderResponse, isValidRazorpayRefundResponse } from "@/lib/razorpay-contracts";

describe("Razorpay response contracts", () => {
  it("accepts only the exact INR order returned for the expected amount", () => {
    expect(isValidRazorpayOrderResponse({ id: "order_1", amount: 250000, currency: "INR", status: "created" }, 250000)).toBe(true);
    expect(isValidRazorpayOrderResponse({ id: "order_1", amount: 249999, currency: "INR", status: "created" }, 250000)).toBe(false);
    expect(isValidRazorpayOrderResponse({ id: "order_1", amount: 250000, currency: "USD", status: "created" }, 250000)).toBe(false);
    expect(isValidRazorpayOrderResponse({ id: "order_1", amount: 250000, currency: "INR", status: "paid" }, 250000)).toBe(false);
  });

  it("accepts only the exact refund linked to the intended captured payment", () => {
    const expected = { paymentId: "pay_1", amountPaise: 25000 };
    expect(isValidRazorpayRefundResponse({ id: "rfnd_1", payment_id: "pay_1", amount: 25000, status: "pending" }, expected)).toBe(true);
    expect(isValidRazorpayRefundResponse({ id: "rfnd_1", payment_id: "pay_other", amount: 25000, status: "pending" }, expected)).toBe(false);
    expect(isValidRazorpayRefundResponse({ id: "rfnd_1", payment_id: "pay_1", amount: 24999, status: "pending" }, expected)).toBe(false);
    expect(isValidRazorpayRefundResponse({ id: "rfnd_1", payment_id: "pay_1", amount: 25000, status: "failed" }, expected)).toBe(false);
  });
});
