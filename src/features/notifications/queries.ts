import "server-only";
import { prisma } from "@/lib/prisma";

export async function getUserNotifications(userId: string) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId }, orderBy: { createdAt: "desc" }, take: 60,
      select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { notifications, unreadCount };
}

export async function getNotificationChannelPreferences(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { phone: true, phoneVerifiedAt: true, smsNotificationsEnabled: true, whatsappNotificationsEnabled: true },
  });
}
