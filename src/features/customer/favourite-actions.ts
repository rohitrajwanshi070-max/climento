"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const providerIdSchema = z.string().trim().min(1).max(64);

export async function saveProviderAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["CUSTOMER"]);
  try { enforceRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return;
    throw error;
  }
  const parsed = providerIdSchema.safeParse(formData.get("providerId"));
  if (!parsed.success) return;

  const provider = await prisma.provider.findFirst({
    where: { id: parsed.data, isActive: true, verificationStatus: "VERIFIED", user: { status: "ACTIVE" } },
    select: { id: true },
  });
  if (!provider) return;

  await prisma.favourite.upsert({
    where: { userId_providerId: { userId: user.id, providerId: provider.id } },
    update: {},
    create: { userId: user.id, providerId: provider.id },
  });
  revalidatePath("/explore");
  revalidatePath("/customer");
  revalidatePath("/customer/saved");
}

export async function removeProviderAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["CUSTOMER"]);
  try { enforceRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return;
    throw error;
  }
  const parsed = providerIdSchema.safeParse(formData.get("providerId"));
  if (!parsed.success) return;

  await prisma.favourite.deleteMany({ where: { userId: user.id, providerId: parsed.data } });
  revalidatePath("/explore");
  revalidatePath("/customer");
  revalidatePath("/customer/saved");
}
