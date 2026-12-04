import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(secret ? `Bearer ${secret}` : "");
  return Boolean(secret) && supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Dispatches a bounded batch of verified-account notification emails.
 * Rows are claimed with SKIP LOCKED so concurrent cron invocations cannot
 * send the same queued delivery. Uncertain/failed sends are marked FAILED
 * for operator review rather than automatically risking duplicate emails.
 */
export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const staleBefore = new Date(Date.now() - 30 * 60 * 1000);
  await prisma.notificationDelivery.updateMany({
    where: { channel: "EMAIL", status: "PROCESSING", processingAt: { lt: staleBefore } },
    data: { status: "FAILED", processingAt: null, error: "Delivery worker stopped before recording a result. Review before retrying." },
  });

  const deliveries = await prisma.$transaction(async (tx) => {
    const claimed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id"
      FROM "NotificationDelivery"
      WHERE "channel" = 'EMAIL'::"NotificationChannel"
        AND "status" = 'QUEUED'::"DeliveryStatus"
        AND "attempts" < 5
      ORDER BY "createdAt" ASC
      LIMIT 40
      FOR UPDATE SKIP LOCKED
    `);
    if (!claimed.length) return [];
    const ids = claimed.map((row) => row.id);
    await tx.notificationDelivery.updateMany({
      where: { id: { in: ids }, status: "QUEUED" },
      data: { status: "PROCESSING", processingAt: new Date(), attempts: { increment: 1 } },
    });
    return tx.notificationDelivery.findMany({
      where: { id: { in: ids }, status: "PROCESSING" },
      select: {
        id: true,
        notification: {
          select: {
            title: true, body: true, link: true,
            user: { select: { email: true, emailVerifiedAt: true, status: true } },
          },
        },
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  let sent = 0;
  let failed = 0;
  for (const delivery of deliveries) {
    const recipient = delivery.notification.user;
    if (!recipient.email || !recipient.emailVerifiedAt || recipient.status !== "ACTIVE") {
      await prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: "SKIPPED", processingAt: null, error: "Recipient email is not verified or account is inactive." } });
      failed += 1;
      continue;
    }
    const title = delivery.notification.title;
    const body = delivery.notification.body ?? "You have a new update on Climento.";
    const link = delivery.notification.link;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
    let destination: string | null = null;
    if (link && baseUrl) {
      try {
        const appOrigin = new URL(baseUrl).origin;
        const candidate = new URL(link, appOrigin);
        if (candidate.origin === appOrigin) destination = candidate.toString();
      } catch { destination = null; }
    }
    const text = [title, "", body, destination ? `Open Climento: ${destination}` : "", "", "You are receiving this email because notifications are enabled for your Climento account."].filter(Boolean).join("\n");
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#18263f"><h2>${escapeHtml(title)}</h2><p style="line-height:1.6">${escapeHtml(body)}</p>${destination ? `<p><a href="${escapeHtml(destination)}">Open Climento</a></p>` : ""}<p style="font-size:12px;color:#64748b">You are receiving this email because notifications are enabled for your Climento account.</p></div>`;
    try {
      const result = await sendEmail({ to: recipient.email, subject: `Climento: ${title}`, text, html });
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: result.delivered
          ? { status: "SENT", sentAt: new Date(), processingAt: null, error: null }
          : { status: "FAILED", processingAt: null, error: "Email provider did not confirm delivery." },
      });
      if (result.delivered) sent += 1;
      else failed += 1;
    } catch (error) {
      console.error("[notifications] email delivery provider threw", { deliveryId: delivery.id, error });
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: { status: "FAILED", processingAt: null, error: "Email provider request failed. Review provider logs before retrying." },
      });
      failed += 1;
    }
  }

  return NextResponse.json({ ok: true, claimed: deliveries.length, sent, failed, checkedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
