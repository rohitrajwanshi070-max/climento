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
    const { verifyCheckoutSignatureWithSecret } = await import("@/lib/payments/signatures");
    const signature = createHmac("sha256", "test-secret").update("order_123|pay_456").digest("hex");
    expect(verifyCheckoutSignatureWithSecret("order_123", "pay_456", signature, "test-secret")).toBe(true);
    expect(verifyCheckoutSignatureWithSecret("order_123", "pay_999", signature, "test-secret")).toBe(false);
    expect(verifyCheckoutSignatureWithSecret("order_123", "pay_456", "bad", "test-secret")).toBe(false);
  });

  it("validates the exact raw webhook body", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "webhook-secret";
    const { verifyWebhookSignatureWithSecret } = await import("@/lib/payments/signatures");
    const body = '{"event":"payment.captured"}';
    const signature = createHmac("sha256", "webhook-secret").update(body).digest("hex");
    expect(verifyWebhookSignatureWithSecret(body, signature, "webhook-secret")).toBe(true);
    expect(verifyWebhookSignatureWithSecret(body + " ", signature, "webhook-secret")).toBe(false);
  });
});
