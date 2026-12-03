import type { Paise } from "@/lib/money";

export type BookingCompletionCheck = {
  status: string;
  totalAmount: Paise;
  netPaid: Paise;
  hasActiveDispute: boolean;
  hasPendingRefund: boolean;
  commissionExists: boolean;
};

export function canCompleteBooking(input: BookingCompletionCheck): boolean {
  return input.status === "IN_PROGRESS"
    && input.totalAmount > 0n
    && input.netPaid === input.totalAmount
    && !input.hasActiveDispute
    && !input.hasPendingRefund
    && !input.commissionExists;
}
