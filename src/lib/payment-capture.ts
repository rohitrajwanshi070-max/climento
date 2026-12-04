export type CaptureReplayDecision = "PROCESS" | "ALREADY_RECORDED" | "CONFLICT";

/**
 * A gateway order should resolve to exactly one captured payment in Climento.
 * Re-delivery of the same payment is idempotent; a different payment ID for
 * an already-captured order is an exception that must be surfaced, not ignored.
 */
export function decideCaptureReplay(input: {
  status: string;
  registeredPaymentId: string | null;
  incomingPaymentId: string;
}): CaptureReplayDecision {
  const capturedStatuses = ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"];
  if (!capturedStatuses.includes(input.status)) return "PROCESS";
  return input.registeredPaymentId === input.incomingPaymentId
    ? "ALREADY_RECORDED"
    : "CONFLICT";
}
