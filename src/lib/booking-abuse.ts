export type BookingAbuseSignal = "SELF_BOOKING" | "BURST_REQUESTS" | "DUPLICATE_SLOT";

export function evaluateBookingAbuse(input: {
  customerUserId: string;
  providerUserId: string;
  recentPendingRequests: number;
  duplicateActiveSlot: boolean;
  isSelfBooking?: boolean;
}): { blocked: boolean; signals: BookingAbuseSignal[] } {
  const signals: BookingAbuseSignal[] = [];
  if (input.customerUserId === input.providerUserId || input.isSelfBooking) signals.push("SELF_BOOKING");
  if (input.recentPendingRequests >= 8) signals.push("BURST_REQUESTS");
  if (input.duplicateActiveSlot) signals.push("DUPLICATE_SLOT");
  return { blocked: signals.length > 0, signals };
}
