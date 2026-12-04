import { describe, expect, it, vi } from "vitest";
import { assertLedgerBalanced, buildBalancedLedgerLines, persistBalancedLedgerMovement } from "@/lib/ledger";
import { payoutAttemptIdempotencyKey } from "@/lib/payout-attempt";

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
  it("persists payout movements as exact balanced INR journal entries", async () => {
    const create = vi.fn().mockResolvedValue({ id: "ledger-1" });
    const tx = { ledgerTransaction: { create } } as never;

    await persistBalancedLedgerMovement(tx, {
      sourceType: "PAYOUT_PROCESSED",
      sourceId: "payout-123",
      description: "Partner payout confirmed",
      amount: 125050n,
      debitAccount: "SERVICE_PARTNER_PAYABLE",
      creditAccount: "RAZORPAY_CLEARING",
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        sourceType: "PAYOUT_PROCESSED",
        sourceId: "payout-123",
        description: "Partner payout confirmed",
        currency: "INR",
        entries: {
          create: [
            { accountCode: "SERVICE_PARTNER_PAYABLE", direction: "DEBIT", amount: "1250.50", currency: "INR" },
            { accountCode: "RAZORPAY_CLEARING", direction: "CREDIT", amount: "1250.50", currency: "INR" },
          ],
        },
      },
    });
  });

  it("does not write a ledger transaction for an invalid payout amount", async () => {
    const create = vi.fn();
    const tx = { ledgerTransaction: { create } } as never;

    await expect(persistBalancedLedgerMovement(tx, {
      sourceType: "PAYOUT_PROCESSED",
      sourceId: "payout-invalid",
      description: "Invalid payout",
      amount: 0n,
      debitAccount: "SERVICE_PARTNER_PAYABLE",
      creditAccount: "RAZORPAY_CLEARING",
    })).rejects.toThrow(/positive amount/i);

    expect(create).not.toHaveBeenCalled();
  });

});

describe("payout gateway attempt identity", () => {
  it("uses a distinct stable idempotency key for each retry attempt", () => {
    expect(payoutAttemptIdempotencyKey("payout-123", 0)).toBe("payout-123:0");
    expect(payoutAttemptIdempotencyKey("payout-123", 1)).toBe("payout-123:1");
    expect(payoutAttemptIdempotencyKey("payout-123", 1)).toBe(payoutAttemptIdempotencyKey("payout-123", 1));
  });

  it("rejects invalid payout IDs and attempt counters", () => {
    expect(() => payoutAttemptIdempotencyKey("", 0)).toThrow(/payout ID/i);
    expect(() => payoutAttemptIdempotencyKey("payout-123", -1)).toThrow(/attempt/i);
    expect(() => payoutAttemptIdempotencyKey("payout-123", 1.5)).toThrow(/attempt/i);
  });
});
