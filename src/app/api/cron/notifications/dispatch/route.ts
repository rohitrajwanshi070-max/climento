import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/send";
import { sendSms, sendWhatsApp } from "@/lib/notifications/channels";
import { escapeNotificationHtml, resolveNotificationDestination } from "@/lib/notifications/email-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(secret ? "Bearer " + secret : "");
  return Boolean(secret) && supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

/** Claims a bounded batch with SKIP LOCKED. Failed/uncertain sends require operator review to avoid duplicates. */
export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const staleBefore = new Date(Date.now() - 30 * 60 * 1000);
  await prisma.notificationDelivery.updateMany({
    where: { channel: { in: ["EMAIL", "SMS", "WHATSAPP"] }, status: "PROCESSING", processingAt: { lt: staleBefore } },
    data: { status: "FAILED", processingAt: null, error: "Delivery worker stopped before recording a result. Review before retrying." },
  });

  const deliveries = await prisma.$transaction(async (tx) => {
    const claimed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM "NotificationDelivery"
      WHERE "channel" IN ('EMAIL'::"NotificationChannel", 'SMS'::"NotificationChannel", 'WHATSAPP'::"NotificationChannel")
        AND "status" = 'QUEUED'::"DeliveryStatus" AND "attempts" < 5
      ORDER BY "createdAt" ASC LIMIT 40 FOR UPDATE SKIP LOCKED
    `);
    if (!claimed.length) return [];
    const ids = claimed.map((row) => row.id);
    await tx.notificationDelivery.updateMany({ where: { id: { in: ids }, status: "QUEUED" }, data: { status: "PROCESSING", processingAt: new Date(), attempts: { increment: 1 } } });
    return tx.notificationDelivery.findMany({
      where: { id: { in: ids }, status: "PROCESSING" },
      select: {
        id: true, channel: true,
        notification: { select: { title: true, body: true, link: true, user: { select: {
          email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true,
          smsNotificationsEnabled: true, whatsappNotificationsEnabled: true, status: true,
        } } } },
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  const counts = { sent: 0, failed: 0, skipped: 0, byChannel: { EMAIL: 0, SMS: 0, WHATSAPP: 0 } };
  for (const delivery of deliveries) {
    const recipient = delivery.notification.user;
    const eligible = recipient.status === "ACTIVE" && (
      (delivery.channel === "EMAIL" && Boolean(recipient.email && recipient.emailVerifiedAt)) ||
      (delivery.channel === "SMS" && Boolean(recipient.phone && recipient.phoneVerifiedAt && recipient.smsNotificationsEnabled)) ||
      (delivery.channel === "WHATSAPP" && Boolean(recipient.phone && recipient.phoneVerifiedAt && recipient.whatsappNotificationsEnabled))
    );
    if (!eligible) {
      await prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: "SKIPPED", processingAt: null, error: "Recipient is inactive, unverified or has not opted in to this channel." } });
      counts.skipped += 1;
      continue;
    }

    const title = delivery.notification.title;
    const body = delivery.notification.body ?? "You have a new update on Climento.";
    let result: { delivered: boolean; providerMessageId?: string } = { delivered: false };
    try {
      if (delivery.channel === "EMAIL") {
        const destination = resolveNotificationDestination(delivery.notification.link, process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL);
        const text = [title, "", body, destination ? "Open Climento: " + destination : "", "", "You are receiving this email because notifications are enabled for your Climento account."].filter(Boolean).join("\n");
        const html = '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#18263f"><h2>' + escapeNotificationHtml(title) + '</h2><p style="line-height:1.6">' + escapeNotificationHtml(body) + '</p>' + (destination ? '<p><a href="' + escapeNotificationHtml(destination) + '">Open Climento</a></p>' : "") + '<p style="font-size:12px;color:#64748b">You are receiving this email because notifications are enabled for your Climento account.</p></div>';
        result = await sendEmail({ to: recipient.email!, subject: "Climento: " + title, text, html });
      } else if (delivery.channel === "SMS") {
        result = await sendSms({ to: recipient.phone!, text: "Climento: " + title + ". " + body });
      } else if (delivery.channel === "WHATSAPP") {
        result = await sendWhatsApp({ to: recipient.phone!, title, body });
      }
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: result.delivered
          ? { status: "SENT", sentAt: new Date(), processingAt: null, error: null, providerMessageId: result.providerMessageId ?? null }
          : { status: "FAILED", processingAt: null, error: delivery.channel + " provider did not confirm delivery." },
      });
      if (result.delivered) {
        counts.sent += 1;
        if (delivery.channel === "EMAIL") counts.byChannel.EMAIL += 1;
        else if (delivery.channel === "SMS") counts.byChannel.SMS += 1;
        else if (delivery.channel === "WHATSAPP") counts.byChannel.WHATSAPP += 1;
      }
      else counts.failed += 1;
    } catch (error) {
      console.error("[notifications] delivery provider threw", { deliveryId: delivery.id, channel: delivery.channel, error });
      await prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: "FAILED", processingAt: null, error: "Provider request failed. Review provider logs before retrying." } });
      counts.failed += 1;
    }
  }

  return NextResponse.json({ ok: true, claimed: deliveries.length, ...counts, checkedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
