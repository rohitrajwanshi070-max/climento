import { getAdminPayoutOverview } from "@/features/admin/payout-queries";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { AppError, RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { serializeCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await assertSession(["ADMIN", "SUPER_ADMIN"]);
    await enforceSharedRateLimit("account", session.user.id);
    const data = await getAdminPayoutOverview();
    const rowCount = data.eligible.length + data.partnerBalances.length + data.payouts.length;
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "admin.report.export",
        entityType: "AdminReport",
        entityId: "payouts",
        metadata: { rowCount, format: "csv" },
      },
    });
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
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    if (status >= 500) console.error("[admin] payout export failed", error);
    return Response.json({ error: status === 429 ? "Too many exports. Please wait and try again." : status === 401 ? "Sign in to continue." : status === 403 ? "You do not have access to this report." : "The report could not be generated." }, {
      status,
      headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": String(error instanceof RateLimitedError ? error.retryAfterSeconds : 60) } : {}) },
    });
  }
}
