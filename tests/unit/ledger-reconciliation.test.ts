import { describe, expect, it } from "vitest";
import { evaluateLedgerIntegrity, type LedgerIntegrityTransaction } from "@/lib/ledger-reconciliation";

const balanced: LedgerIntegrityTransaction = {
  id: "ledger-1",
  sourceType: "PAYMENT_CAPTURE",
  sourceId: "payment-1",
  currency: "INR",
  entries: [
    { accountCode: "RAZORPAY_CLEARING", direction: "DEBIT", amount: "100.00", currency: "INR" },
    { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "CREDIT", amount: "100.00", currency: "INR" },
  ],
};

describe("evaluateLedgerIntegrity", () => {
  it("accepts balanced INR journals", () => {
    expect(evaluateLedgerIntegrity([balanced])).toEqual([]);
  });

  it("detects unequal debit and credit totals", () => {
    const issue = { ...balanced, entries: [balanced.entries[0]!, { ...balanced.entries[1]!, amount: "99.99" }] };
    expect(evaluateLedgerIntegrity([issue]).map((item) => item.code)).toContain("UNBALANCED");
  });

  it("detects duplicate immutable source references", () => {
    const duplicate = { ...balanced, id: "ledger-2" };
    expect(evaluateLedgerIntegrity([balanced, duplicate]).map((item) => item.code)).toEqual(["DUPLICATE_SOURCE", "DUPLICATE_SOURCE"]);
  });

  it("detects too few entries, non-positive values and currency mismatch", () => {
    const invalid = {
      ...balanced,
      entries: [
        { accountCode: "RAZORPAY_CLEARING", direction: "DEBIT", amount: "0.00", currency: "USD" },
      ],
    };
    expect(evaluateLedgerIntegrity([invalid]).map((item) => item.code)).toEqual([
      "TOO_FEW_ENTRIES", "NON_POSITIVE_AMOUNT", "CURRENCY_MISMATCH", "UNBALANCED",
    ]);
  });

  it("rejects malformed amounts and invalid directions", () => {
    const invalid = {
      ...balanced,
      entries: [
        { accountCode: "A", direction: "SIDEWAYS", amount: "not-money", currency: "INR" },
        { accountCode: "B", direction: "CREDIT", amount: "1.00", currency: "INR" },
      ],
    };
    expect(evaluateLedgerIntegrity([invalid]).map((item) => item.code)).toEqual([
      "INVALID_AMOUNT", "INVALID_DIRECTION",
    ]);
  });
});
