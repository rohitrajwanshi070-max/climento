import type { Paise } from "@/lib/money";

export type BookingPaymentKind = "DEPOSIT" | "BALANCE";

export function getBookingPaymentPlan(input: {
  status: string;
  totalAmount: Paise;
  depositAmount: Paise;
  amountPaid: Paise;
}): { kind: BookingPaymentKind; amount: Paise } | null {
  const { status, totalAmount, depositAmount, amountPaid } = input;
  if (totalAmount <= 0n || depositAmount < 0n || depositAmount > totalAmount || amountPaid < 0n || amountPaid > totalAmount) {
    return null;
  }

  if (status === "ACCEPTED") {
    const amount = depositAmount - amountPaid;
    return amount > 0n ? { kind: "DEPOSIT", amount } : null;
  }

  if (status === "CONFIRMED") {
    // A balance can only be collected after the agreed deposit has been captured.
    if (amountPaid < depositAmount) return null;
    const amount = totalAmount - amountPaid;
    return amount > 0n ? { kind: "BALANCE", amount } : null;
  }

  return null;
}
