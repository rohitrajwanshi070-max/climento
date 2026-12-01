import { afterEach, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";

const original = { key: process.env.RAZORPAY_KEY_SECRET, webhook: process.env.RAZORPAY_WEBHOOK_SECRET };

afterEach(() => {
  if (original.key === undefined) delete process.env.RAZORPAY_KEY_SECRET; else process.env.RAZORPAY_KEY_SECRET = original.key;
  if (original.webhook === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET; else process.env.RAZORPAY_WEBHOOK_SECRET = original.webhook;
});

describe("Razorpay signature verification", () => {
  it("accepts a valid checkout signature and rejects tampering", async () => {
    process.env.RAZORPAY_KEY_SECRET = "test-secret";
    const { verifyRazorpayCheckoutSignature } = await import("@/lib/payments/razorpay");
    const signature = createHmac("sha256", "test-secret").update("order_123|pay_456").digest("hex");
    expect(verifyRazorpayCheckoutSignature("order_123", "pay_456", signature)).toBe(true);
    expect(verifyRazorpayCheckoutSignature("order_123", "pay_999", signature)).toBe(false);
    expect(verifyRazorpayCheckoutSignature("order_123", "pay_456", "bad")).toBe(false);
  });

  it("validates the exact raw webhook body", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "webhook-secret";
    const { verifyRazorpayWebhookSignature } = await import("@/lib/payments/razorpay");
    const body = '{"event":"payment.captured"}';
    const signature = createHmac("sha256", "webhook-secret").update(body).digest("hex");
    expect(verifyRazorpayWebhookSignature(body, signature)).toBe(true);
    expect(verifyRazorpayWebhookSignature(body + " ", signature)).toBe(false);
  });
});
