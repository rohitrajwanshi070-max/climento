import { parseRupees } from "@/lib/money";

/**
 * Payment rows that mean a booking must not be cancelled or rescheduled
 * automatically. FAILED is deliberately included: a Razorpay order can still
 * have another viable attempt, and legacy records may need gateway review.
 * REFUNDED is included as historical financial activity, not as a live charge.
 */
export const BOOKING_PAYMENT_REVIEW_STATUSES = [
  "CREATED",
  "PENDING",
  "AUTHORIZED",
  "FAILED",
  "CAPTURED",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
] as const;

export function hasPositiveBookingPayment(amountPaid: string): boolean {
  return parseRupees(amountPaid) > 0n;
}
