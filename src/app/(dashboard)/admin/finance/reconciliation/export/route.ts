import { getAdminPayoutOverview } from "@/features/admin/payout-queries";
import {
  getAdminPaymentLedgerReconciliation,
  getAdminPaymentWebhookOverview,
  getAdminRefundExceptionOverview,
} from "@/features/payments/service";
import { requireRole } from "@/lib/auth/guards";
import { serializeCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [ledger, webhooks, refunds, payouts] = await Promise.all([
    getAdminPaymentLedgerReconciliation(),
    getAdminPaymentWebhookOverview(),
    getAdminRefundExceptionOverview(),
    getAdminPayoutOverview(),
  ]);
  const payoutExceptions = payouts.payouts.filter((item) => item.status === "FAILED" || (["PENDING", "PROCESSING"].includes(item.status) && !item.gatewayPayoutId));
  const rows: Array<Array<string | number | null>> = [
    ["Report", "Climento finance exception snapshot (read-only; not a bank settlement report)"],
    ["Generated at", new Date().toISOString()],
    ["Captured payments checked", ledger.checked],
    [],
    ["Payment ledger exceptions", "Payment ID", "Exception code"],
    ...ledger.issues.map((item) => ["LEDGER", item.paymentId, item.code]),
    [],
    ["Unprocessed webhooks", "Event ID", "Event type", "State", "Received at", "Error"],
    ...webhooks.map((item) => ["WEBHOOK", item.eventId, item.eventType, item.state, item.receivedAt.toISOString(), item.error]),
    [],
    ["Delayed refunds", "Refund ID", "Booking", "Amount INR", "Status", "Gateway refund ID", "Last updated"],
    ...refunds.map((item) => ["REFUND", item.id, item.booking.reference, item.amount, item.status, item.gatewayRefundId, item.updatedAt.toISOString()]),
    [],
    ["Payout exceptions", "Payout ID", "Partner", "Amount INR", "Status", "Gateway payout ID", "Failure reason"],
    ...payoutExceptions.map((item) => ["PAYOUT", item.id, item.partnerName, item.amount, item.status, item.gatewayPayoutId, item.failureReason]),
  ];
  return new Response("\uFEFF" + serializeCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="climento-finance-exceptions.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
