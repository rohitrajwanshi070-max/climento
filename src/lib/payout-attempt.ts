/** Stable but attempt-specific RazorpayX idempotency key for a payout reservation. */
export function payoutAttemptIdempotencyKey(payoutId: string, attempt: number): string {
  if (!payoutId.trim() || payoutId.length > 64) throw new Error("A valid payout ID is required.");
  if (!Number.isSafeInteger(attempt) || attempt < 0) throw new Error("Payout attempt must be a non-negative safe integer.");
  return `${payoutId}:${attempt}`;
}
