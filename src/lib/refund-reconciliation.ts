import { parseRupees, type Paise } from "@/lib/money";

/** Booking.amountPaid must track net captured funds after each confirmed refund. */
export function canApplyBookingRefund(input: { bookingAmountPaid: string; refundAmount: string }): boolean {
  try {
    const paid = parseRupees(input.bookingAmountPaid);
    const refund = parseRupees(input.refundAmount);
    return refund > 0n && paid >= refund;
  } catch {
    // Invalid monetary strings are never eligible for a financial state change.
    return false;
  }
}


export function isBookingFullyRefunded(input: {
  capturedPayments: Array<{ amount: Paise; amountRefunded: Paise }>;
  pendingRefundCount: number;
}): boolean {
  if (input.pendingRefundCount > 0 || input.capturedPayments.length === 0) return false;
  return input.capturedPayments.every(
    (payment) => payment.amount > 0n && payment.amountRefunded >= 0n && payment.amountRefunded === payment.amount,
  );
}


/** Exact-paise guard for partial refunds, including active refund reservations. */
export function canReserveRefundAmount(input: { capturedAmount: string; amountRefunded: string; reservedAmount: string; requestedAmount: string }): boolean {
  try {
    const captured = parseRupees(input.capturedAmount);
    const refunded = parseRupees(input.amountRefunded);
    const reserved = parseRupees(input.reservedAmount);
    const requested = parseRupees(input.requestedAmount);
    const available = captured - refunded - reserved;
    return requested > 0n && available > 0n && requested <= available;
  } catch { return false; }
}
