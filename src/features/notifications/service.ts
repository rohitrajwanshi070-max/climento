import "server-only";
import type { NotificationType, Prisma } from "@prisma/client";

type NotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
};

export async function createInAppNotification(
  tx: Prisma.TransactionClient,
  input: NotificationInput,
) {
  return tx.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
    },
    select: { id: true },
  });
}
