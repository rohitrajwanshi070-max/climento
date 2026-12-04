"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { FormState } from "@/features/auth/form-state";

const schema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(32).regex(/^[A-Z0-9_-]+$/, "Use letters, numbers, hyphens or underscores only."),
  description: z.string().trim().max(240).optional(),
  discountType: z.enum(["PERCENT", "FIXED"]),
  value: z.coerce.number().positive().finite(),
  maxDiscount: z.union([z.literal(""), z.coerce.number().positive().finite()]).optional(),
  minBookingAmount: z.union([z.literal(""), z.coerce.number().nonnegative().finite()]).optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  usageLimit: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
});

async function admin() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return null;
    throw error;
  }
  return user;
}

export async function createPromotionAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const actor = await admin();
  if (!actor) return { error: "Too many changes. Please wait and try again." };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the promotion details." };
  const data = parsed.data;
  if (data.discountType === "PERCENT" && data.value > 100) return { error: "Percentage discount cannot exceed 100%." };
  if (data.discountType === "FIXED" && data.maxDiscount !== "" && data.maxDiscount !== undefined) return { error: "Maximum discount is only used for percentage promotions." };
  const startsAt = data.startsAt ? new Date(data.startsAt) : null;
  const endsAt = data.endsAt ? new Date(data.endsAt) : null;
  if (startsAt && Number.isNaN(startsAt.getTime())) return { error: "Invalid start date." };
  if (endsAt && Number.isNaN(endsAt.getTime())) return { error: "Invalid end date." };
  if (startsAt && endsAt && endsAt <= startsAt) return { error: "End date must be after the start date." };
  try {
    await prisma.$transaction(async (tx) => {
      const promotion = await tx.promotion.create({
        data: {
          code: data.code,
          description: data.description || null,
          discountType: data.discountType,
          value: data.value.toFixed(2),
          maxDiscount: data.maxDiscount === "" || data.maxDiscount === undefined ? null : data.maxDiscount.toFixed(2),
          minBookingAmount: data.minBookingAmount === "" || data.minBookingAmount === undefined ? null : data.minBookingAmount.toFixed(2),
          startsAt,
          endsAt,
          usageLimit: data.usageLimit === "" || data.usageLimit === undefined ? null : data.usageLimit,
        },
      });
      await tx.auditLog.create({
        data: { actorId: actor.id, action: "promotion.create", entityType: "Promotion", entityId: promotion.id, metadata: { code: promotion.code, discountType: promotion.discountType, value: promotion.value.toString() } },
      });
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return { error: "That promotion code already exists." };
    throw error;
  }
  revalidatePath("/admin/promotions");
  revalidatePath("/admin");
  return { success: "Promotion created and is ready according to its schedule." };
}

export async function togglePromotionAction(formData: FormData): Promise<void> {
  const actor = await admin();
  if (!actor) return;
  const id = z.string().min(1).max(64).safeParse(formData.get("promotionId"));
  if (!id.success) return;
  await prisma.$transaction(async (tx) => {
    const current = await tx.promotion.findUnique({ where: { id: id.data }, select: { id: true, code: true, isActive: true } });
    if (!current) return;
    await tx.promotion.update({ where: { id: current.id }, data: { isActive: !current.isActive } });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: current.isActive ? "promotion.deactivate" : "promotion.activate", entityType: "Promotion", entityId: current.id, metadata: { code: current.code } },
    });
  });
  revalidatePath("/admin/promotions");
}
