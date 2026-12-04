import { parseRupees } from "@/lib/money";

export type ReconciliationEntry = { accountCode: string; direction: "DEBIT" | "CREDIT"; amount: string };
export type ReconciliationTransaction = { sourceType: string; sourceId: string; entries: ReconciliationEntry[] };
export type ReconciliationPayment = { id: string; status: string; amount: string; amountRefunded: string; refunds: Array<{ id: string; amount: string; status: string }> };
export type ReconciliationIssue = {
  paymentId: string;
  code: "CAPTURE_LEDGER_MISSING" | "CAPTURE_LEDGER_MISMATCH" | "REFUND_TOTAL_MISMATCH" | "REFUND_LEDGER_MISSING" | "REFUND_LEDGER_MISMATCH" | "LEDGER_SOURCE_DUPLICATE";
};

function matchesMovement(transaction: ReconciliationTransaction | undefined, amount: bigint, debitAccount: string, creditAccount: string): boolean {
  if (!transaction || transaction.entries.length !== 2) return false;
  const debitEntries = transaction.entries.filter((entry) => entry.direction === "DEBIT");
  const creditEntries = transaction.entries.filter((entry) => entry.direction === "CREDIT");
  if (debitEntries.length !== 1 || creditEntries.length !== 1) return false;
  const debit = debitEntries[0];
  const credit = creditEntries[0];
  if (!debit || !credit) return false;
  return debit.accountCode === debitAccount && credit.accountCode === creditAccount && parseRupees(debit.amount) === amount && parseRupees(credit.amount) === amount;
}

/** Read-only consistency checks; duplicate immutable source references are never silently overwritten. */
export function evaluatePaymentLedgerReconciliation(payments: ReconciliationPayment[], transactions: ReconciliationTransaction[]): ReconciliationIssue[] {
  const bySource = new Map<string, ReconciliationTransaction[]>();
  for (const transaction of transactions) {
    const key = transaction.sourceType + ":" + transaction.sourceId;
    const rows = bySource.get(key) ?? [];
    rows.push(transaction);
    bySource.set(key, rows);
  }
  const issues: ReconciliationIssue[] = [];
  const sourceFor = (paymentId: string, sourceType: string, sourceId: string): ReconciliationTransaction | undefined => {
    const rows = bySource.get(sourceType + ":" + sourceId) ?? [];
    if (rows.length > 1) issues.push({ paymentId, code: "LEDGER_SOURCE_DUPLICATE" });
    return rows[0];
  };
  for (const payment of payments) {
    const amount = parseRupees(payment.amount);
    const refunded = parseRupees(payment.amountRefunded);
    const isCaptured = ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status);
    if (isCaptured) {
      const capture = sourceFor(payment.id, "PAYMENT_CAPTURE", payment.id);
      if (!capture) issues.push({ paymentId: payment.id, code: "CAPTURE_LEDGER_MISSING" });
      else if (!matchesMovement(capture, amount, "RAZORPAY_CLEARING", "BOOKING_FUNDS_PAYABLE")) issues.push({ paymentId: payment.id, code: "CAPTURE_LEDGER_MISMATCH" });
    }
    const processedRefunds = payment.refunds.filter((refund) => refund.status === "PROCESSED");
    const processedTotal = processedRefunds.reduce((sum, refund) => sum + parseRupees(refund.amount), 0n);
    if (processedTotal !== refunded || refunded > amount) issues.push({ paymentId: payment.id, code: "REFUND_TOTAL_MISMATCH" });
    for (const refund of processedRefunds) {
      const movement = sourceFor(payment.id, "REFUND_PROCESSED", refund.id);
      if (!movement) issues.push({ paymentId: payment.id, code: "REFUND_LEDGER_MISSING" });
      else if (!matchesMovement(movement, parseRupees(refund.amount), "BOOKING_FUNDS_PAYABLE", "RAZORPAY_CLEARING")) issues.push({ paymentId: payment.id, code: "REFUND_LEDGER_MISMATCH" });
    }
  }
  return issues;
}
