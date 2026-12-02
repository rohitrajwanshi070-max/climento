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

describe("Razorpay webhook processing lease", () => {
  it("processes an event when this worker successfully claims it", async () => {
    const { decideWebhookClaim } = await import("@/lib/payment-webhook");
    expect(decideWebhookClaim({ claimed: true, processedAt: false })).toBe("PROCESS");
  });

  it("acknowledges only when a competing worker has completed the event", async () => {
    const { decideWebhookClaim } = await import("@/lib/payment-webhook");
    expect(decideWebhookClaim({ claimed: false, processedAt: true })).toBe("ACKNOWLEDGE");
  });

  it("requests a gateway retry while another worker holds an unfinished lease", async () => {
    const { decideWebhookClaim } = await import("@/lib/payment-webhook");
    expect(decideWebhookClaim({ claimed: false, processedAt: false })).toBe("RETRY");
  });
});
