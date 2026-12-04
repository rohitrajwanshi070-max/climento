"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const inputSchema = z.object({
  targetType: z.enum(["provider", "agency"]),
  targetId: z.string().trim().min(1).max(64),
});

export async function toggleFeaturedListingAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) return; throw error; }

  const parsed = inputSchema.safeParse({
    targetType: formData.get("targetType"),
    targetId: formData.get("targetId"),
  });
  if (!parsed.success) return;

  await prisma.$transaction(async (tx) => {
    if (parsed.data.targetType === "provider") {
      const current = await tx.provider.findFirst({
        where: { id: parsed.data.targetId, isActive: true, verificationStatus: "VERIFIED", user: { status: "ACTIVE" } },
        select: { id: true, isFeatured: true, displayName: true },
      });
      if (!current) return;
      await tx.provider.update({ where: { id: current.id }, data: { isFeatured: !current.isFeatured } });
      await tx.auditLog.create({
        data: { actorId: user.id, action: current.isFeatured ? "listing.unfeature" : "listing.feature", entityType: "Provider", entityId: current.id, metadata: { displayName: current.displayName } },
      });
    } else {
      const current = await tx.agency.findFirst({
        where: { id: parsed.data.targetId, isActive: true, verificationStatus: "VERIFIED" },
        select: { id: true, isFeatured: true, name: true },
      });
      if (!current) return;
      await tx.agency.update({ where: { id: current.id }, data: { isFeatured: !current.isFeatured } });
      await tx.auditLog.create({
        data: { actorId: user.id, action: current.isFeatured ? "listing.unfeature" : "listing.feature", entityType: "Agency", entityId: current.id, metadata: { name: current.name } },
      });
    }
  });

  revalidatePath("/admin/featured");
  revalidatePath("/explore");
  revalidatePath("/admin");
}
