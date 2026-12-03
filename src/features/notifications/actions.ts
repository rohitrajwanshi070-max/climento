"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const notificationIdSchema = z.string().trim().min(1).max(64);

async function getRateLimitedUser() {
  const { user } = await requireRole(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
  try {
    await enforceSharedRateLimit("account", user.id);
  } catch (error) {
    if (!(error instanceof RateLimitedError)) console.error("[notifications] shared rate-limit service unavailable");
    return null;
  }
  return user;
}

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const user = await getRateLimitedUser();
  if (!user) return;

  const parsed = notificationIdSchema.safeParse(formData.get("notificationId"));
  if (!parsed.success) return;

  await prisma.notification.updateMany({
    where: { id: parsed.data, userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await getRateLimitedUser();
  if (!user) return;

  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
}


/** Permanently removes only this user's notifications that have already been read. */
export async function clearReadNotificationsAction(): Promise<void> {
  const user = await getRateLimitedUser();
  if (!user) return;

  await prisma.notification.deleteMany({
    where: { userId: user.id, readAt: { not: null } },
  });
  revalidatePath("/notifications");
}
