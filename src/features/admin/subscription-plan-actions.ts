"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { FormState } from "@/features/auth/form-state";

const createSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(32).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).optional(),
  priceMonthly: z.coerce.number().min(0).max(10000000),
  priceYearly: z.union([z.literal(""), z.coerce.number().min(0).max(100000000)]).optional(),
  commissionRateOverride: z.union([z.literal(""), z.coerce.number().min(0).max(100)]).optional(),
  features: z.string().max(2000).optional(),
});

async function getAdmin() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) return null; throw error; }
  return user;
}

export async function createSubscriptionPlanAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const actor = await getAdmin();
  if (!actor) return { error: "Too many changes. Please wait and try again." };
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the plan details." };
  const data = parsed.data;
  const features = (data.features ?? "").split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 20);
  try {
    const plan = await prisma.subscriptionPlan.create({
      data: {
        code: data.code,
        name: data.name,
        description: data.description || null,
        priceMonthly: data.priceMonthly.toFixed(2),
        priceYearly: data.priceYearly === "" || data.priceYearly === undefined ? null : data.priceYearly.toFixed(2),
        commissionRateOverride: data.commissionRateOverride === "" || data.commissionRateOverride === undefined ? null : data.commissionRateOverride.toFixed(2),
        features: features.length ? features : undefined,
      },
      select: { id: true, code: true, name: true },
    });
    await prisma.auditLog.create({
      data: { actorId: actor.id, action: "subscription_plan.create", entityType: "SubscriptionPlan", entityId: plan.id, metadata: { code: plan.code, name: plan.name } },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return { error: "That plan code already exists." };
    throw error;
  }
  revalidatePath("/admin/plans");
  revalidatePath("/admin");
  return { success: "Subscription plan created. It is a catalogue entry; paid billing is not activated by this action." };
}

export async function toggleSubscriptionPlanAction(formData: FormData): Promise<void> {
  const actor = await getAdmin();
  if (!actor) return;
  const id = z.string().trim().min(1).max(64).safeParse(formData.get("planId"));
  if (!id.success) return;
  await prisma.$transaction(async (tx) => {
    const plan = await tx.subscriptionPlan.findUnique({ where: { id: id.data }, select: { id: true, code: true, isActive: true } });
    if (!plan) return;
    await tx.subscriptionPlan.update({ where: { id: plan.id }, data: { isActive: !plan.isActive } });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: plan.isActive ? "subscription_plan.deactivate" : "subscription_plan.activate", entityType: "SubscriptionPlan", entityId: plan.id, metadata: { code: plan.code } },
    });
  });
  revalidatePath("/admin/plans");
}
