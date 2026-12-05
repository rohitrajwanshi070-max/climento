import { parseRupees } from "@/lib/money";

export type LedgerIntegrityEntry = { accountCode: string; direction: string; amount: string; currency: string };
export type LedgerIntegrityTransaction = { id: string; sourceType: string; sourceId: string; currency: string; entries: LedgerIntegrityEntry[] };
export type LedgerIntegrityIssue = {
  transactionId: string;
  source: string;
  code: "DUPLICATE_SOURCE" | "TOO_FEW_ENTRIES" | "INVALID_AMOUNT" | "NON_POSITIVE_AMOUNT" | "INVALID_DIRECTION" | "CURRENCY_MISMATCH" | "UNBALANCED";
};

/** Read-only journal checks. It never repairs or mutates financial records. */
export function evaluateLedgerIntegrity(transactions: LedgerIntegrityTransaction[]): LedgerIntegrityIssue[] {
  const issues: LedgerIntegrityIssue[] = [];
  const sourceCounts = new Map<string, number>();

  for (const transaction of transactions) {
    const source = `${transaction.sourceType}:${transaction.sourceId}`;
    sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1);
    if (transaction.entries.length < 2) issues.push({ transactionId: transaction.id, source, code: "TOO_FEW_ENTRIES" });

    let debit = 0n;
    let credit = 0n;
    let debitCount = 0;
    let creditCount = 0;
    let invalidAmount = false;
    let nonPositive = false;
    let invalidDirection = false;
    let currencyMismatch = transaction.currency !== "INR";

    for (const entry of transaction.entries) {
      if (entry.currency !== transaction.currency) currencyMismatch = true;
      const validDirection = entry.direction === "DEBIT" || entry.direction === "CREDIT";
      if (!validDirection) invalidDirection = true;

      // Validate the amount even when the direction is invalid so a corrupt
      // line can report both defects instead of hiding one behind the other.
      try {
        const amount = parseRupees(entry.amount);
        if (amount <= 0n) nonPositive = true;
        if (!validDirection) continue;
        if (entry.direction === "DEBIT") { debit += amount; debitCount += 1; }
        else { credit += amount; creditCount += 1; }
      } catch {
        invalidAmount = true;
      }
    }

    if (invalidAmount) issues.push({ transactionId: transaction.id, source, code: "INVALID_AMOUNT" });
    if (nonPositive) issues.push({ transactionId: transaction.id, source, code: "NON_POSITIVE_AMOUNT" });
    if (invalidDirection) issues.push({ transactionId: transaction.id, source, code: "INVALID_DIRECTION" });
    if (currencyMismatch) issues.push({ transactionId: transaction.id, source, code: "CURRENCY_MISMATCH" });
    if (!invalidAmount && !invalidDirection && (debitCount === 0 || creditCount === 0 || debit !== credit)) {
      issues.push({ transactionId: transaction.id, source, code: "UNBALANCED" });
    }
  }

  for (const transaction of transactions) {
    const source = `${transaction.sourceType}:${transaction.sourceId}`;
    if ((sourceCounts.get(source) ?? 0) > 1) issues.push({ transactionId: transaction.id, source, code: "DUPLICATE_SOURCE" });
  }
  return issues;
}
