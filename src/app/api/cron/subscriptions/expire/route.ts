import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { createInAppNotification } from "@/features/notifications/service";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BATCH_SIZE = 250;

/**
 * Scheduled subscription lifecycle maintenance.
 * Configure the scheduler to call this endpoint with Authorization: Bearer
 * <CRON_SECRET>. It never charges or renews a customer; gateway-backed renewal
 * must be confirmed separately before a subscription period is extended.
 *
 * Rows are claimed with FOR UPDATE SKIP LOCKED so overlapping scheduler runs
 * cannot expire or notify the same subscription twice.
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
  const expired = await prisma.$transaction(async (tx) => {
    const claimed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id"
      FROM "Subscription"
      WHERE "status" IN (
        'ACTIVE'::"SubscriptionStatus",
        'TRIALING'::"SubscriptionStatus",
        'PAST_DUE'::"SubscriptionStatus"
      )
      AND "currentPeriodEnd" <= ${now}
      ORDER BY "currentPeriodEnd" ASC
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    `);
    if (!claimed.length) return 0;

    const rows = await tx.subscription.findMany({
      where: { id: { in: claimed.map((row) => row.id) } },
      select: {
        id: true,
        providerId: true,
        agencyId: true,
        status: true,
        currentPeriodEnd: true,
        cancelAtPeriodEnd: true,
        provider: { select: { userId: true } },
        agency: { select: { ownerId: true } },
        plan: { select: { name: true } },
      },
    });

    for (const row of rows) {
      // The row lock is held until commit. Transition, audit and notification
      // are atomic, so a retry cannot duplicate the expiry notice.
      await tx.subscription.update({
        where: { id: row.id },
        data: { status: "EXPIRED", cancelAtPeriodEnd: false },
      });
      const scheduledCancellation = row.cancelAtPeriodEnd;
      await tx.auditLog.create({
        data: {
          action: scheduledCancellation ? "subscription.cancel_at_period_end" : "subscription.expire",
          entityType: "Subscription",
          entityId: row.id,
          metadata: {
            previousStatus: row.status,
            providerId: row.providerId,
            agencyId: row.agencyId,
            periodEndedAt: row.currentPeriodEnd.toISOString(),
            reason: scheduledCancellation
              ? "The scheduled cancellation reached the end of its paid period."
              : "The billing period ended without a confirmed renewal.",
          },
        },
      });

      const recipientId = row.provider?.userId ?? row.agency?.ownerId;
      if (recipientId) {
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "SYSTEM",
          title: scheduledCancellation ? "Your Climento plan has ended" : "Your Climento plan expired",
          body: scheduledCancellation
            ? `${row.plan.name} ended as scheduled. You can choose an active plan whenever you are ready.`
            : `${row.plan.name} expired because no renewal was confirmed. Choose an active plan to restore its benefits.`,
          link: row.agencyId ? "/agency/settings" : "/provider/settings",
        });
      }
    }
    return rows.length;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 10_000, timeout: 30_000 });

  return NextResponse.json(
    { ok: true, expired, checkedAt: now.toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
