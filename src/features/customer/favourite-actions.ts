"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const providerIdSchema = z.string().trim().min(1).max(64);

export async function saveProviderAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["CUSTOMER"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return;
    console.error("[shared-rate-limit] Favourite mutation blocked");
    return;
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
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return;
    console.error("[shared-rate-limit] Favourite mutation blocked");
    return;
  }
  const parsed = providerIdSchema.safeParse(formData.get("providerId"));
  if (!parsed.success) return;

  await prisma.favourite.deleteMany({ where: { userId: user.id, providerId: parsed.data } });
  revalidatePath("/explore");
  revalidatePath("/customer");
  revalidatePath("/customer/saved");
}


export async function saveAgencyAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["CUSTOMER"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return;
    console.error("[shared-rate-limit] Favourite mutation blocked");
    return;
  }
  const parsed = providerIdSchema.safeParse(formData.get("agencyId"));
  if (!parsed.success) return;
  const agency = await prisma.agency.findFirst({
    where: { id: parsed.data, isActive: true, verificationStatus: "VERIFIED", owner: { status: "ACTIVE" } },
    select: { id: true },
  });
  if (!agency) return;
  await prisma.favourite.upsert({
    where: { userId_agencyId: { userId: user.id, agencyId: agency.id } },
    update: {},
    create: { userId: user.id, agencyId: agency.id },
  });
  revalidatePath("/agencies");
  revalidatePath("/customer");
  revalidatePath("/customer/saved");
}

export async function removeAgencyAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["CUSTOMER"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return;
    console.error("[shared-rate-limit] Favourite mutation blocked");
    return;
  }
  const parsed = providerIdSchema.safeParse(formData.get("agencyId"));
  if (!parsed.success) return;
  await prisma.favourite.deleteMany({ where: { userId: user.id, agencyId: parsed.data } });
  revalidatePath("/agencies");
  revalidatePath("/customer");
  revalidatePath("/customer/saved");
}
