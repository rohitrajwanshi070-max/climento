/**
 * Compare a previously persisted Razorpay event with a redelivery that uses
 * the same event ID. Canonical key ordering avoids false mismatches caused by
 * JSON object key order while still rejecting changed content.
 */
function canonicalJson(value: unknown): string {
  const normalize = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(normalize);
    if (input !== null && typeof input === "object") {
      return Object.fromEntries(
        Object.entries(input as Record<string, unknown>)
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([key, nested]) => [key, normalize(nested)]),
      );
    }
    return input;
  };

  return JSON.stringify(normalize(value)) ?? "undefined";
}

export function isSameWebhookEvent(input: {
  storedEventType: string;
  storedPayload: unknown;
  incomingEventType: string;
  incomingPayload: unknown;
}): boolean {
  return input.storedEventType === input.incomingEventType
    && canonicalJson(input.storedPayload) === canonicalJson(input.incomingPayload);
}

export type WebhookClaimDecision = "PROCESS" | "ACKNOWLEDGE" | "RETRY";

/** Never acknowledge an unprocessed event merely because another worker owns its lease. */
export function decideWebhookClaim(input: {
  claimed: boolean;
  processedAt: boolean;
}): WebhookClaimDecision {
  if (input.processedAt) return "ACKNOWLEDGE";
  return input.claimed ? "PROCESS" : "RETRY";
}

/** Verify the refund webhook is for the exact captured payment and INR amount reserved locally. */
export function matchesRefundWebhook(input: {
  gatewayPaymentId: string | null;
  paymentCurrency: string;
  incomingPaymentId: string | undefined;
  incomingCurrency: string | undefined;
  incomingAmount: number | undefined;
  expectedAmountPaise: number;
}): boolean {
  return Boolean(input.gatewayPaymentId)
    && input.incomingPaymentId === input.gatewayPaymentId
    && input.paymentCurrency === "INR"
    && input.incomingCurrency === "INR"
    && Number.isSafeInteger(input.incomingAmount)
    && input.incomingAmount === input.expectedAmountPaise
    && Number.isSafeInteger(input.expectedAmountPaise)
    && input.expectedAmountPaise > 0;
}

/** Prevent a signed event name from contradicting the gateway entity's own state. */
export function matchesPaymentWebhookStatus(eventType: string, entityStatus: string | undefined): boolean {
  if (eventType === "payment.captured") return entityStatus === "captured";
  if (eventType === "payment.failed") return entityStatus === "failed";
  if (eventType === "refund.processed") return entityStatus === "processed";
  if (eventType === "refund.failed") return entityStatus === "failed";
  return false;
}


/** Reject malformed signed envelopes before they reach persistence or event dispatch. */
export function isValidWebhookEnvelope(value: unknown): value is { event: string } {
  return value !== null
    && typeof value === "object"
    && !Array.isArray(value)
    && typeof (value as Record<string, unknown>).event === "string"
    && (value as Record<string, string>).event.length > 0
    && (value as Record<string, string>).event.length <= 100
    && !(value as Record<string, string>).event.includes("\\u0000");
}
