export function matchesRazorpaySubscriptionCharge(input: {
  subscriptionId: string;
  expectedAmountPaise: bigint;
  payment: { id?: string; subscription_id?: string; status?: string; currency?: string; amount?: number } | null | undefined;
}): boolean {
  const payment = input.payment;
  return Boolean(payment?.id) &&
    payment?.subscription_id === input.subscriptionId &&
    payment.status === "captured" &&
    payment.currency === "INR" &&
    Number.isSafeInteger(payment.amount) &&
    (payment.amount ?? 0) > 0 &&
    input.expectedAmountPaise > 0n &&
    input.expectedAmountPaise <= BigInt(Number.MAX_SAFE_INTEGER) &&
    BigInt(payment.amount!) === input.expectedAmountPaise;
}
