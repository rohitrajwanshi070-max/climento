import { describe, expect, it } from "vitest";
import { canAdminRetryWebhookEvent } from "@/lib/payment-webhook";
import { decideWebhookClaim, isSameWebhookEvent, isValidWebhookEnvelope, isValidWebhookEventId, isSupportedRazorpayWebhookEvent, matchesPaymentWebhookStatus, matchesRefundWebhook } from "@/lib/payment-webhook";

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

describe("Razorpay webhook processing lease", () => {
  it("processes an event when this worker successfully claims it", async () => {
    expect(decideWebhookClaim({ claimed: true, processedAt: false })).toBe("PROCESS");
  });

  it("acknowledges only when a competing worker has completed the event", async () => {
    expect(decideWebhookClaim({ claimed: false, processedAt: true })).toBe("ACKNOWLEDGE");
  });

  it("requests a gateway retry while another worker holds an unfinished lease", async () => {
    expect(decideWebhookClaim({ claimed: false, processedAt: false })).toBe("RETRY");
  });
});

describe("Razorpay refund webhook matching", () => {
  const valid = {
    gatewayPaymentId: "pay_123",
    paymentCurrency: "INR",
    incomingPaymentId: "pay_123",
    incomingCurrency: "INR",
    incomingAmount: 12500,
    expectedAmountPaise: 12500,
  };

  it("accepts the exact linked payment and refund amount", async () => {
    expect(matchesRefundWebhook(valid)).toBe(true);
  });

  it("rejects a refund linked to a different payment", async () => {
    const { matchesRefundWebhook } = await import("@/lib/payment-webhook");
    expect(matchesRefundWebhook({ ...valid, incomingPaymentId: "pay_other" })).toBe(false);
  });

  it("rejects missing or non-INR currency and amount fields", async () => {
    const { matchesRefundWebhook } = await import("@/lib/payment-webhook");
    expect(matchesRefundWebhook({ ...valid, incomingCurrency: undefined })).toBe(false);
    expect(matchesRefundWebhook({ ...valid, incomingAmount: undefined })).toBe(false);
    expect(matchesRefundWebhook({ ...valid, incomingCurrency: "USD" })).toBe(false);
  });



  it("rejects missing or mismatched linked payment identifiers", () => {
    expect(matchesRefundWebhook({ ...valid, gatewayPaymentId: null })).toBe(false);
    expect(matchesRefundWebhook({ ...valid, incomingPaymentId: undefined })).toBe(false);
    expect(matchesRefundWebhook({ ...valid, incomingPaymentId: "pay_other" })).toBe(false);
  });

  it("rejects a non-INR stored payment even when the incoming refund says INR", () => {
    expect(matchesRefundWebhook({ ...valid, paymentCurrency: "USD" })).toBe(false);
  });

  it("rejects zero, negative, fractional and unsafe refund amounts", () => {
    for (const incomingAmount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(matchesRefundWebhook({ ...valid, incomingAmount })).toBe(false);
    }
    for (const expectedAmountPaise of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN]) {
      expect(matchesRefundWebhook({ ...valid, expectedAmountPaise })).toBe(false);
    }
  });

  it("rejects a refund amount that differs from the reserved amount", async () => {
    const { matchesRefundWebhook } = await import("@/lib/payment-webhook");
    expect(matchesRefundWebhook({ ...valid, incomingAmount: 12499 })).toBe(false);
  });
});


describe("Razorpay event state consistency", () => {
  it("requires each supported event to match the entity status", () => {
    expect(matchesPaymentWebhookStatus("payment.captured", "captured")).toBe(true);
    expect(matchesPaymentWebhookStatus("payment.captured", "failed")).toBe(false);
    expect(matchesPaymentWebhookStatus("payment.failed", "failed")).toBe(true);
    expect(matchesPaymentWebhookStatus("refund.processed", "processed")).toBe(true);
    expect(matchesPaymentWebhookStatus("refund.processed", "failed")).toBe(false);
    expect(matchesPaymentWebhookStatus("refund.failed", "failed")).toBe(true);
    expect(matchesPaymentWebhookStatus("unsupported.event", "processed")).toBe(false);
  });
});



describe("Razorpay supported webhook event allowlist", () => {
  it("accepts only event types with implemented reconciliation handlers", () => {
    for (const event of [
      "payment.captured", "payment.failed", "subscription.activated", "subscription.charged", "subscription.cancelled", "subscription.halted", "subscription.completed", "refund.processed", "refund.failed",
      "payout.queued", "payout.initiated", "payout.processed", "payout.failed", "payout.reversed",
    ]) {
      expect(isSupportedRazorpayWebhookEvent(event)).toBe(true);
    }
  });

  it("rejects syntactically valid but unsupported event types", () => {
    for (const event of ["order.paid", "subscription.paused", "subscription.updated", "payment.authorized", "payout.updated"]) {
      expect(isSupportedRazorpayWebhookEvent(event)).toBe(false);
    }
  });
});

describe("Razorpay webhook envelope validation", () => {
  it("accepts a non-empty bounded event name on a JSON object", () => {
    expect(isValidWebhookEnvelope({ event: "payment.captured", payload: {} })).toBe(true);
  });

  it("rejects null, arrays, primitives, missing, malformed and oversized event names", () => {
    for (const value of [
      null, [], "payment.captured", 42, {}, { event: "" },
      { event: " Payment.captured" }, { event: "payment captured" },
      { event: "payment\n.captured" }, { event: "payment..captured" },
      { event: "x".repeat(101) },
    ]) {
      expect(isValidWebhookEnvelope(value)).toBe(false);
    }
  });

  it("accepts opaque bounded event IDs without control characters", () => {
    expect(isValidWebhookEventId("evt_123-abc")).toBe(true);
    expect(isValidWebhookEventId("a".repeat(255))).toBe(true);
  });

  it("rejects empty, padded, oversized and control-character event IDs", () => {
    for (const value of ["", " evt_123", "evt_123 ", "evt\n123", "evt\t123", "a".repeat(256)]) {
      expect(isValidWebhookEventId(value)).toBe(false);
    }
  });
});

describe("administrator webhook retry eligibility", () => {
  const now = new Date("2026-12-05T12:00:00.000Z");
  const base = { eventType: "payment.captured", processedAt: null, processingAt: null, error: "Gateway order was not linked yet.", now };
  it("allows a failed unprocessed supported event", () => expect(canAdminRetryWebhookEvent(base)).toBe(true));
  it("allows a stale abandoned processing lease", () => expect(canAdminRetryWebhookEvent({ ...base, error: null, processingAt: new Date(now.getTime() - 16 * 60 * 1000) })).toBe(true));
  it("rejects a currently active worker lease", () => expect(canAdminRetryWebhookEvent({ ...base, error: null, processingAt: new Date(now.getTime() - 60 * 1000) })).toBe(false));
  it("never retries a completed event", () => expect(canAdminRetryWebhookEvent({ ...base, processedAt: new Date() })).toBe(false));
  it("does not replay an untouched received event", () => expect(canAdminRetryWebhookEvent({ ...base, error: null })).toBe(false));
  it("rejects unsupported event types even when an error is present", () => expect(canAdminRetryWebhookEvent({ ...base, eventType: "payment.authorized" })).toBe(false));
});

describe("Razorpay subscription lifecycle support", () => {
  it("accepts supported recurring subscription lifecycle events", () => {
    for (const event of ["subscription.pending", "subscription.authenticated", "subscription.activated", "subscription.charged", "subscription.paused", "subscription.resumed", "subscription.halted", "subscription.cancelled", "subscription.completed"]) {
      expect(isSupportedRazorpayWebhookEvent(event)).toBe(true);
    }
    expect(isSupportedRazorpayWebhookEvent("subscription.unknown")).toBe(false);
  });
});
