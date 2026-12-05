import { getAdminDisputes } from "@/features/disputes/service";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { serializeCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await assertSession(["ADMIN", "SUPER_ADMIN"]);
    await enforceSharedRateLimit("account", session.user.id);
    const disputes = await getAdminDisputes();
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "admin.report.export",
        entityType: "AdminReport",
        entityId: "disputes",
        metadata: { rowCount: disputes.length, format: "csv" },
      },
    });
    const rows: Array<Array<string | number | null>> = [
      ["Report", "Climento administrative dispute register"],
      ["Generated at", new Date().toISOString()],
      ["Scope", "Latest 100 dispute records; customer and partner contact details excluded"],
      [],
      [
        "Dispute ID", "Booking reference", "Dispute status", "Attention", "Age hours",
        "Reason", "Customer description", "Resolution", "Customer name",
        "Service", "Professional / agency", "Booking status", "Booking total INR",
        "Booking amount paid INR", "Captured payment amount INR", "Refunded amount INR",
        "Refund records", "Financially reconciled", "Reconciliation date",
        "Reconciliation note", "Opened at", "Last updated",
      ],
      ...disputes.map((item) => [
        item.id,
        item.booking.reference,
        item.status,
        item.attention,
        item.ageHours,
        item.reason,
        item.description,
        item.resolution,
        item.booking.customer.user.name,
        item.booking.service.title,
        item.booking.provider?.displayName ?? item.booking.agency?.name ?? "Unassigned",
        item.booking.status,
        item.booking.totalAmount,
        item.booking.amountPaid,
        item.booking.capturedAmount,
        item.booking.refundedAmount,
        item.booking.refunds.map((refund) => `${refund.status}: ${refund.amount} INR; gateway reference: ${refund.hasGatewayReference ? "present" : "missing"}`).join(" | "),
        item.financialReconciledAt ? "YES" : "NO",
        item.financialReconciledAt?.toISOString() ?? null,
        item.financialReconciliationNote,
        item.createdAt.toISOString(),
        item.updatedAt.toISOString(),
      ]),
    ];
    return new Response("\uFEFF" + serializeCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="climento-dispute-register.csv"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    if (status >= 500) console.error("[admin] dispute export failed", error);
    return Response.json({ error: status === 429 ? "Too many exports. Please wait and try again." : status === 401 ? "Sign in to continue." : status === 403 ? "You do not have access to this report." : "The report could not be generated." }, {
      status,
      headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": String(error instanceof AppError && error.details && typeof error.details === "object" && "retryAfterSeconds" in error.details ? error.details.retryAfterSeconds : 60) } : {}) },
    });
  }
}
