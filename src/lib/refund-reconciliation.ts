import type { Paise } from "@/lib/money";

export function isBookingFullyRefunded(input: {
  capturedPayments: Array<{ amount: Paise; amountRefunded: Paise }>;
  pendingRefundCount: number;
}): boolean {
  if (input.pendingRefundCount > 0 || input.capturedPayments.length === 0) return false;
  return input.capturedPayments.every(
    (payment) => payment.amount > 0n && payment.amountRefunded >= 0n && payment.amountRefunded === payment.amount,
  );
}
