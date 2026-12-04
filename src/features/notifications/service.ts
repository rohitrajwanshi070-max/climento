import "server-only";
import type { NotificationType, Prisma } from "@prisma/client";

type NotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
};

/** Creates the in-app event and queues an email only for a verified address.
 * Delivery is asynchronous; this function never claims that an email was sent.
 */
export async function createInAppNotification(
  tx: Prisma.TransactionClient,
  input: NotificationInput,
) {
  const notification = await tx.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
    },
    select: { id: true },
  });

  const recipient = await tx.user.findUnique({
    where: { id: input.userId },
    select: { email: true, emailVerifiedAt: true, status: true },
  });
  if (recipient?.email && recipient.emailVerifiedAt && recipient.status === "ACTIVE") {
    await tx.notificationDelivery.create({
      data: { notificationId: notification.id, channel: "EMAIL", status: "QUEUED" },
    });
  }
  return notification;
}
