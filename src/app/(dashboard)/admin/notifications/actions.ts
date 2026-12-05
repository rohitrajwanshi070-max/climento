"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function retryNotificationDeliveryAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) throw new Error("Too many notification actions. Please wait and try again.");
    throw new Error("Notification security checks are unavailable.");
  }
  const id = String(formData.get("deliveryId") ?? "").trim();
  if (!id || id.length > 64) throw new Error("Invalid notification delivery reference.");

  await prisma.$transaction(async (tx) => {
    const row = await tx.notificationDelivery.findFirst({
      where: { id, status: "FAILED", attempts: { lt: 5 } },
      select: {
        id: true, channel: true, attempts: true,
        notification: { select: { userId: true, user: { select: {
          emailVerifiedAt: true, phone: true, phoneVerifiedAt: true,
          smsNotificationsEnabled: true, whatsappNotificationsEnabled: true, status: true,
        } } } },
      },
    });
    if (!row || row.notification.user.status !== "ACTIVE") throw new Error("This delivery is no longer eligible for retry.");
    const recipient = row.notification.user;
    const eligible = row.channel === "EMAIL" ? Boolean(recipient.emailVerifiedAt)
      : row.channel === "SMS" ? Boolean(recipient.phone && recipient.phoneVerifiedAt && recipient.smsNotificationsEnabled)
      : row.channel === "WHATSAPP" ? Boolean(recipient.phone && recipient.phoneVerifiedAt && recipient.whatsappNotificationsEnabled)
      : false;
    if (!eligible) throw new Error("The recipient is no longer verified or opted in to this notification channel.");
    const changed = await tx.notificationDelivery.updateMany({
      where: { id: row.id, status: "FAILED", attempts: row.attempts },
      data: { status: "QUEUED", error: null, processingAt: null },
    });
    if (changed.count !== 1) throw new Error("This delivery was updated by another administrator.");
    await tx.auditLog.create({
      data: {
        actorId: user.id, action: "notification.delivery.retry", entityType: "NotificationDelivery", entityId: row.id,
        metadata: { recipientUserId: row.notification.userId, channel: row.channel, previousAttempts: row.attempts },
      },
    });
  });
  revalidatePath("/admin/notifications");
  revalidatePath("/admin");
}
