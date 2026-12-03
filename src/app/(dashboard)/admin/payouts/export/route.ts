import { getAdminPayoutOverview } from "@/features/admin/payout-queries";
import { requireRole } from "@/lib/auth/guards";
import { serializeCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const data = await getAdminPayoutOverview();
  const rows: Array<Array<string | number | null>> = [
    ["Report", "Climento payout review snapshot (not proof of transfer)"],
    ["Generated at", new Date().toISOString()],
    [],
    ["Queue type", "Booking reference", "Partner type", "Partner", "Gross booking value INR", "Platform commission INR", "Captured after refunds INR", "Partner payable INR", "Eligibility", "Review reason", "Masked verified destination"],
    ...data.eligible.map((item) => [
      "ACCRUED", item.reference, item.partnerType, item.partnerName, item.grossAmount, item.commissionAmount, item.capturedNetAmount, item.netAmount, item.eligible ? "READY_FOR_REVIEW" : "NEEDS_ATTENTION", item.reason, item.payoutDestinations.map((account) => account.maskedDestination).join(" | "),
    ]),
    [],
    ["Partner balance summary", "Partner type", "Partner", "Booking allocations", "Ready count", "Held count", "Ready amount INR", "Held amount INR"],
    ...data.partnerBalances.map((partner) => [
      "PARTNER_BALANCE", partner.partnerType, partner.partnerName, partner.bookingCount, partner.readyCount, partner.heldCount, partner.readyAmount, partner.heldAmount,
    ]),
    [],
    ["Payout history", "Payout ID", "Partner", "Amount INR", "Currency", "Status", "Masked destination", "Created at", "Processed at", "Gateway payout reference", "Failure reason"],
    ...data.payouts.map((payout) => [
      "RECORDED_PAYOUT", payout.id, payout.partnerName, payout.amount, payout.currency, payout.status, payout.destination, payout.createdAt.toISOString(), payout.processedAt?.toISOString() ?? null, payout.gatewayPayoutId, payout.failureReason,
    ]),
  ];
  const body = serializeCsv(rows);
  return new Response("\uFEFF" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="climento-payout-review.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}