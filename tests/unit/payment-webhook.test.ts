import { describe, expect, it } from "vitest";
import { isSameWebhookEvent } from "@/lib/payment-webhook";

describe("Razorpay webhook event identity", () => {
  it("accepts an identical event redelivery", () => {
    const payload = { event: "payment.captured", payload: { payment: { entity: { id: "pay_1", amount: 25000 } } } };
    expect(isSameWebhookEvent({
      storedEventType: "payment.captured",
      storedPayload: payload,
      incomingEventType: "payment.captured",
      incomingPayload: payload,
    })).toBe(true);
  });

  it("ignores JSON object key ordering when comparing a redelivery", () => {
    expect(isSameWebhookEvent({
      storedEventType: "payment.captured",
      storedPayload: { event: "payment.captured", payload: { id: "pay_1", amount: 25000 } },
      incomingEventType: "payment.captured",
      incomingPayload: { payload: { amount: 25000, id: "pay_1" }, event: "payment.captured" },
    })).toBe(true);
  });

  it("rejects a reused event ID with a different event type", () => {
    expect(isSameWebhookEvent({
      storedEventType: "payment.failed",
      storedPayload: { event: "payment.failed" },
      incomingEventType: "payment.captured",
      incomingPayload: { event: "payment.captured" },
    })).toBe(false);
  });

  it("rejects a reused event ID with changed payment details", () => {
    expect(isSameWebhookEvent({
      storedEventType: "payment.captured",
      storedPayload: { paymentId: "pay_1", amount: 25000 },
      incomingEventType: "payment.captured",
      incomingPayload: { paymentId: "pay_2", amount: 25000 },
    })).toBe(false);
  });
});
