import { parseRupees, toDecimalString } from "@/lib/money";

export function evaluatePayoutEligibility(input: {
  grossAmount: string;
  commissionAmount: string;
  capturedNetAmount: string;
  hasVerifiedDestination: boolean;
}) {
  const gross = parseRupees(input.grossAmount);
  const commission = parseRupees(input.commissionAmount);
  const captured = parseRupees(input.capturedNetAmount);
  const net = gross - commission;

  if (gross <= 0n || commission < 0n || commission > gross) {
    return { eligible: false, reason: "Booking financial allocation needs review.", netAmount: "0.00" };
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
