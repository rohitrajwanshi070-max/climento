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
