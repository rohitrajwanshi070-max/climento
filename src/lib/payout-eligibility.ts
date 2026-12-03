import { parseRupees, toDecimalString } from "@/lib/money";

export type CompletionLedgerEntry = { accountCode: string; direction: "DEBIT" | "CREDIT"; amount: string };

/** Verify the exact booking-completion allocation before a partner amount enters payout review. */
export function matchesBookingCompletionAllocation(input: {
  totalAmount: string;
  commissionAmount: string;
  entries: CompletionLedgerEntry[];
}): boolean {
  const total = parseRupees(input.totalAmount);
  const commission = parseRupees(input.commissionAmount);
  if (total <= 0n || commission < 0n || commission > total) return false;
  const partnerNet = total - commission;
  const expected: CompletionLedgerEntry[] = [
    { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "DEBIT", amount: toDecimalString(total) },
  ];
  if (commission > 0n) expected.push({ accountCode: "PLATFORM_COMMISSION_REVENUE", direction: "CREDIT", amount: toDecimalString(commission) });
  if (partnerNet > 0n) expected.push({ accountCode: "SERVICE_PARTNER_PAYABLE", direction: "CREDIT", amount: toDecimalString(partnerNet) });
  if (input.entries.length !== expected.length) return false;
  return expected.every((line) => input.entries.filter((entry) =>
    entry.accountCode === line.accountCode
    && entry.direction === line.direction
    && parseRupees(entry.amount) === parseRupees(line.amount),
  ).length === 1);
}

export function evaluatePayoutEligibility(input: {
  grossAmount: string;
  commissionAmount: string;
  capturedNetAmount: string;
  hasVerifiedDestination: boolean;
  hasValidCompletionAllocation: boolean;
  hasDisputeHold?: boolean;
  hasPendingRefund?: boolean;
}) {
  const gross = parseRupees(input.grossAmount);
  const commission = parseRupees(input.commissionAmount);
  const captured = parseRupees(input.capturedNetAmount);
  const net = gross - commission;

  if (gross <= 0n || commission < 0n || commission > gross) {
    return { eligible: false, reason: "Booking financial allocation needs review.", netAmount: "0.00" };
  }
  if (!input.hasValidCompletionAllocation) {
    return { eligible: false, reason: "Booking completion ledger allocation is missing or inconsistent.", netAmount: toDecimalString(net) };
  }
  if (input.hasDisputeHold) {
    return { eligible: false, reason: "An active dispute or a customer-favour resolution places this partner payable on hold until the financial outcome is reconciled.", netAmount: toDecimalString(net) };
  }
  if (input.hasPendingRefund) {
    return { eligible: false, reason: "A pending or processing refund places this partner payable on hold.", netAmount: toDecimalString(net) };
  }
  if (captured !== gross) {
    return { eligible: false, reason: "Full booking payment is not currently captured after refunds.", netAmount: toDecimalString(net) };
  }
  if (net <= 0n) {
    return { eligible: false, reason: "No positive partner payable remains for this booking.", netAmount: "0.00" };
  }
  if (!input.hasVerifiedDestination) {
    return { eligible: false, reason: "A verified payout destination is required.", netAmount: toDecimalString(net) };
  }
  return { eligible: true, reason: null, netAmount: toDecimalString(net) };
}
