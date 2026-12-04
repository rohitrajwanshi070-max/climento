import { getAdminOperationsMetrics } from "@/features/admin/operations-metrics";
import { requireRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

function csvCell(value: string | number): string {
  const text = String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(): Promise<Response> {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const metrics = await getAdminOperationsMetrics();
  const rows: Array<[string, string | number]> = [
    ["Report", "Climento marketplace operations snapshot"],
    ["Generated at", new Date().toISOString()],
    ["Customers", metrics.marketplace.customers],
    ["Professionals", metrics.marketplace.providers],
    ["Agencies", metrics.marketplace.agencies],
    ["All bookings", metrics.bookings.total],
    ["Pending bookings", metrics.bookings.pending],
    ["Completed bookings", metrics.bookings.completed],
    ["Payment records", metrics.payments.total],
    ["Captured or partially refunded payment records", metrics.payments.captured],
    ["Open disputes", metrics.operations.openDisputes],
    ["Open support tickets", metrics.operations.openTickets],
    ["Pending verification requests", metrics.operations.pendingVerifications],
    ["Payout records (not proof of transfer)", metrics.finance.payouts],
    ["Ledger transactions", metrics.finance.ledgerTransactions],
  ];
  const body = rows.map(([label, value]) => [csvCell(label), csvCell(value)].join(",")).join("\r\n");
  return new Response(`\uFEFF${body}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="climento-operations-report.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
