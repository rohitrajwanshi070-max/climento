import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  verifyCheckoutSignatureWithSecret,
  verifyWebhookSignatureWithSecret,
} from "@/lib/payments/signatures";

const secret = "climento-test-secret";

describe("Razorpay signature verification", () => {
  it("accepts a valid checkout signature", () => {
    const orderId = "order_test_123";
    const paymentId = "pay_test_456";
    const signature = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");

    expect(verifyCheckoutSignatureWithSecret(orderId, paymentId, signature, secret)).toBe(true);
  });

  it("rejects a checkout signature for a different order or payment", () => {
    const signature = createHmac("sha256", secret).update("order_a|payment_a").digest("hex");

    expect(verifyCheckoutSignatureWithSecret("order_b", "payment_a", signature, secret)).toBe(false);
    expect(verifyCheckoutSignatureWithSecret("order_a", "payment_b", signature, secret)).toBe(false);
  });

  it("rejects malformed checkout signatures without throwing", () => {
    expect(verifyCheckoutSignatureWithSecret("order", "payment", "not-a-signature", secret)).toBe(false);
    expect(verifyCheckoutSignatureWithSecret("order", "payment", "a".repeat(64), secret)).toBe(false);
  });

  it("accepts a valid webhook signature over the exact raw body", () => {
    const rawBody = '{"event":"payment.captured","payload":{"id":"evt_123"}}';
    const signature = createHmac("sha256", secret).update(rawBody).digest("hex");

    expect(verifyWebhookSignatureWithSecret(rawBody, signature, secret)).toBe(true);
  });

  it("rejects a webhook signature if even one raw-body byte changes", () => {
    const rawBody = '{"event":"payment.captured"}';
    const signature = createHmac("sha256", secret).update(rawBody).digest("hex");

    expect(verifyWebhookSignatureWithSecret(rawBody + " ", signature, secret)).toBe(false);
  });
});
