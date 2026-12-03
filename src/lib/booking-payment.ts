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

  // A confirmed booking can become short of its agreed deposit if a verified
  // partial refund is later processed. Allow the customer to top up that exact
  // deposit shortfall before collecting any balance.
  if (status === "ACCEPTED" || (status === "CONFIRMED" && amountPaid < depositAmount)) {
    const amount = depositAmount - amountPaid;
    return amount > 0n ? { kind: "DEPOSIT", amount } : null;
  }

  if (status === "CONFIRMED" || status === "IN_PROGRESS") {
    // A balance can only be collected after the agreed deposit has been captured.
    if (amountPaid < depositAmount) return null;
    const amount = totalAmount - amountPaid;
    return amount > 0n ? { kind: "BALANCE", amount } : null;
  }

  return null;
}

export function canCaptureBookingPayment(input: {
  kind: string;
  status: string;
  totalAmount: Paise;
  depositAmount: Paise;
  amountPaid: Paise;
  paymentAmount: Paise;
}): boolean {
  const { kind, status, totalAmount, depositAmount, amountPaid, paymentAmount } = input;
  if (
    totalAmount <= 0n ||
    depositAmount < 0n ||
    depositAmount > totalAmount ||
    amountPaid < 0n ||
    paymentAmount <= 0n ||
    amountPaid + paymentAmount > totalAmount
  ) return false;

  if (kind === "DEPOSIT") {
    return (status === "ACCEPTED" || status === "CONFIRMED") && amountPaid + paymentAmount <= depositAmount;
  }

  if (kind === "BALANCE") return (status === "CONFIRMED" || status === "IN_PROGRESS") && amountPaid >= depositAmount;
  return false;
}
