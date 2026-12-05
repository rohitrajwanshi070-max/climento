export const BOOKING_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED",
  "REFUND_PENDING",
  "REFUNDED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/**
 * The booking state machine. Every status change goes through canTransition().
 *
 *  PENDING      customer asked; the professional has not answered
 *  ACCEPTED     professional agreed; waiting for the verified deposit (the slot is held)
 *  CONFIRMED    deposit verified by the payment webhook
 *  CANCELLED    ended before completion; money owed back moves on to REFUND_PENDING
 *  DISPUTED     either side raised a dispute; an admin decides the outcome
 *
 * Who may trigger each transition (customer / provider / admin / system) is enforced in the
 * booking service, not here.
 */
export const BOOKING_TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = {
  PENDING: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: ["CONFIRMED", "CANCELLED"],
  REJECTED: [],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED", "DISPUTED"],
  IN_PROGRESS: ["COMPLETED", "DISPUTED"],
  COMPLETED: ["DISPUTED"],
  CANCELLED: ["REFUND_PENDING"],
  DISPUTED: ["COMPLETED", "CANCELLED", "REFUND_PENDING"],
  REFUND_PENDING: ["REFUNDED"],
  REFUNDED: [],
};

/** Statuses during which the professional's time slot is reserved (mirrors prisma/sql/001_constraints.sql). */
export const SLOT_HOLDING_STATUSES: readonly BookingStatus[] = ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"];

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return BOOKING_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Booking cannot move from ${from} to ${to}`);
  }
}

export function isTerminalStatus(status: BookingStatus): boolean {
  return BOOKING_TRANSITIONS[status].length === 0;
}

export function holdsSlot(status: BookingStatus): boolean {
  return SLOT_HOLDING_STATUSES.includes(status);
}

/** A pending request must not be accepted after its event has already started. */
export function isBookingStartInFuture(startAt: Date, now: Date = new Date()): boolean {
  return startAt.getTime() > now.getTime();
}
