import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifySubscriptionCheckoutSignatureWithSecret } from "@/lib/payments/signatures";

describe("Razorpay subscription checkout signature", () => {
  it("verifies the subscription ID and payment ID pair", () => {
    const secret = "subscription-test-secret";
    const signature = createHmac("sha256", secret).update("sub_123|pay_456").digest("hex");
    expect(verifySubscriptionCheckoutSignatureWithSecret("sub_123", "pay_456", signature, secret)).toBe(true);
    expect(verifySubscriptionCheckoutSignatureWithSecret("sub_999", "pay_456", signature, secret)).toBe(false);
    expect(verifySubscriptionCheckoutSignatureWithSecret("sub_123", "pay_999", signature, secret)).toBe(false);
    expect(verifySubscriptionCheckoutSignatureWithSecret("sub_123", "pay_456", "not-a-signature", secret)).toBe(false);
  });
});
