"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function retryNotificationEmailAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try {
    await enforceSharedRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) throw new Error("Too many notification actions. Please wait and try again.");
    throw new Error("Notification security checks are unavailable.");
  }

  const id = String(formData.get("deliveryId") ?? "").trim();
  if (!id || id.length > 64) throw new Error("Invalid notification delivery reference.");

  await prisma.$transaction(async (tx) => {
    const row = await tx.notificationDelivery.findFirst({
      where: { id, channel: "EMAIL", status: "FAILED", attempts: { lt: 5 } },
      select: { id: true, attempts: true, notification: { select: { userId: true, user: { select: { emailVerifiedAt: true, status: true } } } } },
    });
    if (!row || !row.notification.user.emailVerifiedAt || row.notification.user.status !== "ACTIVE") throw new Error("This delivery is no longer eligible for retry. The recipient must have an active account and verified email.");
    const changed = await tx.notificationDelivery.updateMany({
      where: { id: row.id, status: "FAILED", attempts: row.attempts },
      data: { status: "QUEUED", error: null },
    });
    if (changed.count !== 1) throw new Error("This delivery was updated by another administrator.");
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "notification.email.retry",
        entityType: "NotificationDelivery",
        entityId: row.id,
        metadata: { recipientUserId: row.notification.userId, previousAttempts: row.attempts },
      },
    });
  });

  revalidatePath("/admin/notifications");
  revalidatePath("/admin");
}
