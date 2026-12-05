export function matchesRazorpaySubscriptionCharge(input: {
  subscriptionId: string;
  expectedAmountPaise: bigint;
  payment: { id?: string; subscription_id?: string; status?: string; currency?: string; amount?: number } | null | undefined;
}): boolean {
  const payment = input.payment;
  if (!payment?.id || payment.subscription_id !== input.subscriptionId || payment.status !== "captured" || payment.currency !== "INR") return false;
  if (!Number.isSafeInteger(payment.amount) || (payment.amount ?? 0) <= 0 || input.expectedAmountPaise <= 0n || input.expectedAmountPaise > BigInt(Number.MAX_SAFE_INTEGER)) return false;
  return BigInt(payment.amount!) === input.expectedAmountPaise;
}
