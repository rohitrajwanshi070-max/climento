import type { Prisma } from "@prisma/client";
import { toDecimalString, type Paise } from "@/lib/money";

export type LedgerDirection = "DEBIT" | "CREDIT";

export type BalancedLedgerLine = {
  accountCode: string;
  direction: LedgerDirection;
  amount: Paise;
};

/**
 * Builds the two-sided posting for a simple cash movement.
 * Callers must persist all returned lines in the same database transaction
 * as the business-state change that caused the movement.
 */
export function buildBalancedLedgerLines(
  amount: Paise,
  debitAccount: string,
  creditAccount: string,
): [BalancedLedgerLine, BalancedLedgerLine] {
  if (amount <= 0n) throw new Error("Ledger postings must have a positive amount.");
  if (!debitAccount.trim() || !creditAccount.trim()) throw new Error("Ledger account codes are required.");
  if (debitAccount === creditAccount) throw new Error("A ledger posting must affect two different accounts.");

  return [
    { accountCode: debitAccount, direction: "DEBIT", amount },
    { accountCode: creditAccount, direction: "CREDIT", amount },
  ];
}

export function assertLedgerBalanced(lines: readonly BalancedLedgerLine[]): void {
  if (lines.length < 2) throw new Error("A ledger transaction requires at least two entries.");
  const debit = lines.filter((line) => line.direction === "DEBIT").reduce((total, line) => total + line.amount, 0n);
  const credit = lines.filter((line) => line.direction === "CREDIT").reduce((total, line) => total + line.amount, 0n);
  if (lines.some((line) => line.amount <= 0n)) throw new Error("Ledger entries must be positive.");
  if (debit !== credit) throw new Error("Ledger transaction is not balanced.");
}


/** Persist an immutable, balanced journal movement inside the caller's transaction. */
export async function persistBalancedLedgerMovement(
  tx: Prisma.TransactionClient,
  input: {
    sourceType: string;
    sourceId: string;
    description: string;
    amount: Paise;
    debitAccount: string;
    creditAccount: string;
  },
): Promise<void> {
  const lines = buildBalancedLedgerLines(input.amount, input.debitAccount, input.creditAccount);
  assertLedgerBalanced(lines);
  await tx.ledgerTransaction.create({
    data: {
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      description: input.description,
      currency: "INR",
      entries: {
        create: lines.map((line) => ({
          accountCode: line.accountCode,
          direction: line.direction,
          amount: toDecimalString(line.amount),
          currency: "INR",
        })),
      },
    },
  });
}
