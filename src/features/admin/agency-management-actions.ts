"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  agencyId: z.string().trim().min(1).max(64),
  nextActive: z.enum(["true", "false"]),
  expectedActive: z.enum(["true", "false"]),
  reason: z.string().trim().min(8).max(500),
});

export async function updateManagedAgencyStatusAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) return; throw error; }
  const parsed = schema.safeParse({
    agencyId: formData.get("agencyId"), nextActive: formData.get("nextActive"),
    expectedActive: formData.get("expectedActive"), reason: formData.get("reason"),
  });
  if (!parsed.success) return;
  const nextActive = parsed.data.nextActive === "true";
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Agency" WHERE "id" = ${parsed.data.agencyId} FOR UPDATE`;
    const agency = await tx.agency.findUnique({
      where: { id: parsed.data.agencyId },
      select: { id: true, name: true, isActive: true, verificationStatus: true },
    });
    if (!agency || agency.isActive !== (parsed.data.expectedActive === "true") || agency.isActive === nextActive) return;
    await tx.agency.update({ where: { id: agency.id }, data: { isActive: nextActive } });
    await tx.auditLog.create({ data: {
      actorId: user.id, action: nextActive ? "agency.activated" : "agency.deactivated",
      entityType: "Agency", entityId: agency.id,
      metadata: { name: agency.name, previousActive: agency.isActive, nextActive, verificationStatus: agency.verificationStatus, reason: parsed.data.reason },
    } });
  });
  revalidatePath("/admin/agencies");
  revalidatePath("/admin");
  revalidatePath("/agencies");
}
