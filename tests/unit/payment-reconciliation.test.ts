import { describe, expect, it } from "vitest";
import { evaluatePaymentLedgerReconciliation } from "@/lib/payment-reconciliation";

const payment = { id: "pay_1", status: "PARTIALLY_REFUNDED", amount: "100.00", amountRefunded: "25.00", refunds: [{ id: "ref_1", amount: "25.00", status: "PROCESSED" }] };
const capture = { sourceType: "PAYMENT_CAPTURE", sourceId: "pay_1", entries: [{ accountCode: "RAZORPAY_CLEARING", direction: "DEBIT" as const, amount: "100.00" }, { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "CREDIT" as const, amount: "100.00" }] };
const refund = { sourceType: "REFUND_PROCESSED", sourceId: "ref_1", entries: [{ accountCode: "BOOKING_FUNDS_PAYABLE", direction: "DEBIT" as const, amount: "25.00" }, { accountCode: "RAZORPAY_CLEARING", direction: "CREDIT" as const, amount: "25.00" }] };
const transactions = [capture, refund];

describe("payment ledger reconciliation", () => {
  it("accepts matching capture and refund movements", () => { expect(evaluatePaymentLedgerReconciliation([payment], transactions)).toEqual([]); });
  it("flags a missing capture posting", () => { expect(evaluatePaymentLedgerReconciliation([{ ...payment, status: "CAPTURED", amountRefunded: "0.00", refunds: [] }], [])).toContainEqual({ paymentId: "pay_1", code: "CAPTURE_LEDGER_MISSING" }); });
  it("flags refund total mismatches", () => { expect(evaluatePaymentLedgerReconciliation([{ ...payment, amountRefunded: "20.00" }], transactions)).toContainEqual({ paymentId: "pay_1", code: "REFUND_TOTAL_MISMATCH" }); });
  it("flags processed refunds without ledger movements", () => { expect(evaluatePaymentLedgerReconciliation([payment], [capture])).toContainEqual({ paymentId: "pay_1", code: "REFUND_LEDGER_MISSING" }); });
  it("flags duplicate capture source references", () => { expect(evaluatePaymentLedgerReconciliation([{ ...payment, refunds: [] }], [capture, { ...capture }])).toContainEqual({ paymentId: "pay_1", code: "LEDGER_SOURCE_DUPLICATE" }); });
  it("flags duplicate processed-refund source references", () => { expect(evaluatePaymentLedgerReconciliation([payment], [capture, refund, { ...refund }])).toContainEqual({ paymentId: "pay_1", code: "LEDGER_SOURCE_DUPLICATE" }); });
  it("flags refund ledger account and direction mismatches", () => {
    const badRefund = { ...refund, entries: [{ accountCode: "RAZORPAY_CLEARING", direction: "DEBIT" as const, amount: "25.00" }, { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "CREDIT" as const, amount: "25.00" }] };
    expect(evaluatePaymentLedgerReconciliation([payment], [capture, badRefund])).toContainEqual({ paymentId: "pay_1", code: "REFUND_LEDGER_MISMATCH" });
  });
});
