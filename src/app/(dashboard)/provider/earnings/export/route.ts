import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { parseRupees, toDecimalString } from "@/lib/money";

function csvCell(value: unknown): string {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^[-=+@\\t\\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function GET() {
  const { user } = await requireRole(["PROVIDER"]);
  const provider = await prisma.provider.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!provider) return new Response("Professional profile not found", { status: 404 });
  const rows = await prisma.commission.findMany({
    where: { providerId: provider.id, status: { in: ["ACCRUED", "SETTLED", "REVERSED"] } },
    orderBy: { createdAt: "desc" },
    take: 5000,
    select: {
      id: true, baseAmount: true, rate: true, amount: true, status: true, createdAt: true,
      booking: { select: { reference: true, startAt: true, payoutItem: { select: { payout: { select: { status: true, gatewayPayoutId: true, gatewayUtr: true } } } } } },
    },
  });
  const header = ["Booking reference", "Event date", "Allocated at", "Booking value INR", "Commission rate percent", "Commission INR", "Partner net INR", "Commission status", "Payout status", "Gateway payout reference", "Bank UTR"];
  const lines = [header, ...rows.map((row) => [
    row.booking.reference, row.booking.startAt, row.createdAt, row.baseAmount.toString(), row.rate.toString(),
    row.amount.toString(), toDecimalString(parseRupees(row.baseAmount.toString()) - parseRupees(row.amount.toString())), row.status,
    row.booking.payoutItem?.payout.status ?? "NOT_SCHEDULED",
    row.booking.payoutItem?.payout.gatewayPayoutId ?? "", row.booking.payoutItem?.payout.gatewayUtr ?? "",
  ])];
  const body = "\uFEFF" + lines.map((line) => line.map(csvCell).join(",")).join("\r\n");
  return new Response(body, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="climento-professional-earnings.csv"',
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  } });
}
