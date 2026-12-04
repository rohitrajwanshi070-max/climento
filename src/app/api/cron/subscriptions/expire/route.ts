import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Scheduled subscription lifecycle maintenance.
 * Configure the scheduler to call this endpoint with Authorization: Bearer
 * <CRON_SECRET>. It never charges or renews a customer; gateway-backed renewal
 * must be confirmed separately before a subscription period is extended.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const suppliedBytes = Buffer.from(authorization);
  const expectedBytes = Buffer.from(expected);
  const authorized = Boolean(secret) && suppliedBytes.length === expectedBytes.length &&
    timingSafeEqual(suppliedBytes, expectedBytes);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const now = new Date();
  const eligible: SubscriptionStatus[] = ["ACTIVE", "TRIALING", "PAST_DUE"];
  const expired = await prisma.$transaction(async (tx) => {
    const rows = await tx.subscription.findMany({
      where: {
        status: { in: eligible },
        currentPeriodEnd: { lte: now },
      },
      select: { id: true, providerId: true, agencyId: true, status: true, currentPeriodEnd: true },
      orderBy: { currentPeriodEnd: "asc" },
      take: 250,
    });
    if (!rows.length) return 0;
    const ids = rows.map((row) => row.id);
    const changed = await tx.subscription.updateMany({
      where: { id: { in: ids }, status: { in: eligible }, currentPeriodEnd: { lte: now } },
      data: { status: "EXPIRED", cancelAtPeriodEnd: false },
    });
    if (changed.count) {
      await tx.auditLog.createMany({
        data: rows.slice(0, changed.count).map((row) => ({
          action: "subscription.expire",
          entityType: "Subscription",
          entityId: row.id,
          metadata: {
            previousStatus: row.status,
            providerId: row.providerId,
            agencyId: row.agencyId,
            periodEndedAt: row.currentPeriodEnd.toISOString(),
            reason: "Billing period ended without a confirmed renewal",
          },
        })),
      });
    }
    return changed.count;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  return NextResponse.json({ ok: true, expired, checkedAt: now.toISOString() });
}
