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
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const event = (value as Record<string, unknown>).event;
  return typeof event === "string"
    && event.length <= 100
    && /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)*$/.test(event);
}

/** Event IDs are opaque gateway identifiers, but must be safe to persist and log. */
export function isValidWebhookEventId(value: string): boolean {
  return value.length > 0
    && value.length <= 255
    && value.trim() === value
    && !/[\u0000-\u001f\u007f]/.test(value);
}

/** Only event types with implemented, audited reconciliation handlers are persisted. */
export function isSupportedRazorpayWebhookEvent(event: string): boolean {
  return new Set([
    "payment.captured",
    "payment.failed",
    "subscription.pending",
    "subscription.authenticated",
    "subscription.activated",
    "subscription.charged",
    "subscription.cancelled",
    "subscription.halted",
    "subscription.paused",
    "subscription.resumed",
    "subscription.completed",
    "refund.processed",
    "refund.failed",
    "payout.queued",
    "payout.initiated",
    "payout.processed",
    "payout.failed",
    "payout.reversed",
  ]).has(event);
}
/** Decide whether an administrator may retry a failed or abandoned signed gateway event. */
export function canAdminRetryWebhookEvent(input: {
  eventType: string;
  processedAt: Date | null;
  processingAt: Date | null;
  error: string | null;
  now: Date;
  staleAfterMs?: number;
}): boolean {
  if (input.processedAt || !isSupportedRazorpayWebhookEvent(input.eventType)) return false;
  const staleBefore = input.now.getTime() - (input.staleAfterMs ?? 15 * 60 * 1000);
  if (input.processingAt && input.processingAt.getTime() >= staleBefore) return false;
  return Boolean(input.error?.trim())
    || Boolean(input.processingAt && input.processingAt.getTime() < staleBefore);
}
