import { describe, expect, it } from "vitest";
import { assertLedgerBalanced, buildBalancedLedgerLines } from "@/lib/ledger";

describe("double-entry ledger helpers", () => {
  it("builds equal debit and credit entries in integer paise", () => {
    const lines = buildBalancedLedgerLines(125050n, "RAZORPAY_CLEARING", "BOOKING_FUNDS_PAYABLE");
    expect(lines).toEqual([
      { accountCode: "RAZORPAY_CLEARING", direction: "DEBIT", amount: 125050n },
      { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "CREDIT", amount: 125050n },
    ]);
    expect(() => assertLedgerBalanced(lines)).not.toThrow();
  });

  it("rejects zero and negative amounts", () => {
    expect(() => buildBalancedLedgerLines(0n, "A", "B")).toThrow(/positive amount/i);
    expect(() => buildBalancedLedgerLines(-1n, "A", "B")).toThrow(/positive amount/i);
  });

  it("rejects missing or identical account codes", () => {
    expect(() => buildBalancedLedgerLines(100n, "", "B")).toThrow(/required/i);
    expect(() => buildBalancedLedgerLines(100n, "A", "A")).toThrow(/different accounts/i);
  });

  it("detects an unbalanced manually-constructed transaction", () => {
    expect(() => assertLedgerBalanced([
      { accountCode: "A", direction: "DEBIT", amount: 100n },
      { accountCode: "B", direction: "CREDIT", amount: 99n },
    ])).toThrow(/not balanced/i);
  });

  it("rejects a transaction with only one entry", () => {
    expect(() => assertLedgerBalanced([
      { accountCode: "A", direction: "DEBIT", amount: 100n },
    ])).toThrow(/at least two/i);
  });
});
