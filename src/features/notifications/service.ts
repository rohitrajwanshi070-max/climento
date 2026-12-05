import "server-only";
import type { NotificationType, Prisma } from "@prisma/client";

type NotificationInput = { userId: string; type: NotificationType; title: string; body: string; link: string };

/** Creates the in-app event and queues only channels explicitly enabled by the account owner. */
export async function createInAppNotification(tx: Prisma.TransactionClient, input: NotificationInput) {
  const notification = await tx.notification.create({
    data: { userId: input.userId, type: input.type, title: input.title, body: input.body, link: input.link },
    select: { id: true },
  });
  const recipient = await tx.user.findUnique({
    where: { id: input.userId },
    select: { email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true, smsNotificationsEnabled: true, whatsappNotificationsEnabled: true, status: true },
  });
  if (recipient?.status !== "ACTIVE") return notification;
  const channels: Array<"EMAIL" | "SMS" | "WHATSAPP"> = [];
  if (recipient.email && recipient.emailVerifiedAt) channels.push("EMAIL");
  if (recipient.phone && recipient.phoneVerifiedAt && recipient.smsNotificationsEnabled) channels.push("SMS");
  if (recipient.phone && recipient.phoneVerifiedAt && recipient.whatsappNotificationsEnabled) channels.push("WHATSAPP");
  if (channels.length) await tx.notificationDelivery.createMany({
    data: channels.map((channel) => ({ notificationId: notification.id, channel, status: "QUEUED" })),
  });
  return notification;
}
