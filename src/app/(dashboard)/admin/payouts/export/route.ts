import { getAdminPayoutOverview } from "@/features/admin/payout-queries";
import { requireRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

function csvCell(value: string | number | null): string {
  const raw = value === null ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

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
    ["Payout history", "Payout ID", "Partner", "Amount INR", "Currency", "Status", "Masked destination", "Created at", "Processed at", "Gateway payout reference", "Failure reason"],
    ...data.payouts.map((payout) => [
      "RECORDED_PAYOUT", payout.id, payout.partnerName, payout.amount, payout.currency, payout.status, payout.destination, payout.createdAt.toISOString(), payout.processedAt?.toISOString() ?? null, payout.gatewayPayoutId, payout.failureReason,
    ]),
  ];
  const body = rows.map((row) => row.map((value) => csvCell(value ?? null)).join(",")).join("\\r\\n");
  return new Response("\\uFEFF" + body + "\\r\\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="climento-payout-review.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}