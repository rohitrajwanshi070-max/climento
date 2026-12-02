import { parseRupees } from "@/lib/money";

export type ReconciliationEntry = { accountCode: string; direction: "DEBIT" | "CREDIT"; amount: string };
export type ReconciliationTransaction = { sourceType: string; sourceId: string; entries: ReconciliationEntry[] };
export type ReconciliationPayment = { id: string; status: string; amount: string; amountRefunded: string; refunds: Array<{ id: string; amount: string; status: string }> };
export type ReconciliationIssue = { paymentId: string; code: "CAPTURE_LEDGER_MISSING" | "CAPTURE_LEDGER_MISMATCH" | "REFUND_TOTAL_MISMATCH" | "REFUND_LEDGER_MISSING" | "REFUND_LEDGER_MISMATCH" };

function matchesMovement(transaction: ReconciliationTransaction | undefined, amount: bigint, debitAccount: string, creditAccount: string): boolean {
  if (!transaction || transaction.entries.length !== 2) return false;
  const debit = transaction.entries.filter((entry) => entry.direction === "DEBIT");
  const credit = transaction.entries.filter((entry) => entry.direction === "CREDIT");
  return debit.length === 1 && credit.length === 1 && debit[0].accountCode === debitAccount && credit[0].accountCode === creditAccount && parseRupees(debit[0].amount) === amount && parseRupees(credit[0].amount) === amount;
}

/** Read-only consistency checks between payment/refund rows and immutable ledger movements. */
export function evaluatePaymentLedgerReconciliation(payments: ReconciliationPayment[], transactions: ReconciliationTransaction[]): ReconciliationIssue[] {
  const bySource = new Map(transactions.map((transaction) => [transaction.sourceType + ":" + transaction.sourceId, transaction]));
  const issues: ReconciliationIssue[] = [];
  for (const payment of payments) {
    const amount = parseRupees(payment.amount);
    const refunded = parseRupees(payment.amountRefunded);
    const isCaptured = ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status);
    if (isCaptured) {
      const capture = bySource.get("PAYMENT_CAPTURE:" + payment.id);
      if (!capture) issues.push({ paymentId: payment.id, code: "CAPTURE_LEDGER_MISSING" });
      else if (!matchesMovement(capture, amount, "RAZORPAY_CLEARING", "BOOKING_FUNDS_PAYABLE")) issues.push({ paymentId: payment.id, code: "CAPTURE_LEDGER_MISMATCH" });
    }
    const processedRefunds = payment.refunds.filter((refund) => refund.status === "PROCESSED");
    const processedTotal = processedRefunds.reduce((sum, refund) => sum + parseRupees(refund.amount), 0n);
    if (processedTotal !== refunded || refunded > amount) issues.push({ paymentId: payment.id, code: "REFUND_TOTAL_MISMATCH" });
    for (const refund of processedRefunds) {
      const movement = bySource.get("REFUND_PROCESSED:" + refund.id);
      const refundAmount = parseRupees(refund.amount);
      if (!movement) issues.push({ paymentId: payment.id, code: "REFUND_LEDGER_MISSING" });
      else if (!matchesMovement(movement, refundAmount, "BOOKING_FUNDS_PAYABLE", "RAZORPAY_CLEARING")) issues.push({ paymentId: payment.id, code: "REFUND_LEDGER_MISMATCH" });
    }
  }
  return issues;
}