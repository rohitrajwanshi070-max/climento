"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  providerId: z.string().trim().min(1).max(64),
  nextActive: z.enum(["true", "false"]),
  expectedActive: z.enum(["true", "false"]),
  reason: z.string().trim().min(8).max(500),
});

export async function updateManagedProviderListingAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) return; throw error; }
  const parsed = schema.safeParse({
    providerId: formData.get("providerId"), nextActive: formData.get("nextActive"), expectedActive: formData.get("expectedActive"), reason: formData.get("reason"),
  });
  if (!parsed.success) return;
  const nextActive = parsed.data.nextActive === "true";
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Provider" WHERE "id" = ${parsed.data.providerId} FOR UPDATE`;
    const provider = await tx.provider.findUnique({ where: { id: parsed.data.providerId }, select: { id: true, displayName: true, isActive: true, verificationStatus: true } });
    if (!provider || provider.isActive !== (parsed.data.expectedActive === "true") || provider.isActive === nextActive) return;
    await tx.provider.update({ where: { id: provider.id }, data: { isActive: nextActive } });
    await tx.auditLog.create({ data: {
      actorId: user.id, action: nextActive ? "provider.listing.activated" : "provider.listing.deactivated",
      entityType: "Provider", entityId: provider.id,
      metadata: { displayName: provider.displayName, previousActive: provider.isActive, nextActive, verificationStatus: provider.verificationStatus, reason: parsed.data.reason },
    } });
  });
  revalidatePath("/admin/providers");
  revalidatePath("/admin");
  revalidatePath("/providers");
}
