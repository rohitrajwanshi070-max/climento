"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function updateNotificationChannelPreferencesAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/account");
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) return; throw error; }
  const smsEnabled = formData.get("smsNotificationsEnabled") === "on";
  const whatsappEnabled = formData.get("whatsappNotificationsEnabled") === "on";
  const current = await prisma.user.findUnique({ where: { id: user.id }, select: { phone: true, phoneVerifiedAt: true } });
  if ((smsEnabled || whatsappEnabled) && (!current?.phone || !current.phoneVerifiedAt)) return;
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { smsNotificationsEnabled: smsEnabled, whatsappNotificationsEnabled: whatsappEnabled } });
    await tx.auditLog.create({ data: {
      actorId: user.id, action: "notification.preferences.update", entityType: "User", entityId: user.id,
      metadata: { smsNotificationsEnabled: smsEnabled, whatsappNotificationsEnabled: whatsappEnabled },
    } });
  });
  revalidatePath("/account");
  revalidatePath("/notifications");
}
