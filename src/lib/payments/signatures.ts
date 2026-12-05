import { createHmac, timingSafeEqual } from "node:crypto";

function safeHexEqual(expected: string, received: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(received) || !/^[a-f0-9]{64}$/i.test(expected)) return false;
  const left = Buffer.from(expected, "hex");
  const right = Buffer.from(received, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyCheckoutSignatureWithSecret(orderId: string, paymentId: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeHexEqual(expected, signature);
}

export function verifyWebhookSignatureWithSecret(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeHexEqual(expected, signature);
}

/** Razorpay subscription checkout signature: HMAC-SHA256(subscription_id|payment_id). */
export function verifySubscriptionCheckoutSignatureWithSecret(subscriptionId: string, paymentId: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(`${subscriptionId}|${paymentId}`).digest("hex");
  return safeHexEqual(expected, signature);
}
