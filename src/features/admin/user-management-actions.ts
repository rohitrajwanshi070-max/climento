"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  userId: z.string().trim().min(1).max(64),
  nextStatus: z.enum(["ACTIVE", "SUSPENDED"]),
  expectedStatus: z.enum(["ACTIVE", "SUSPENDED", "PENDING", "DELETED"]),
  reason: z.string().trim().min(8, "Please provide a reason of at least 8 characters.").max(500),
});

export async function updateManagedUserStatusAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) return; throw error; }

  const parsed = schema.safeParse({
    userId: formData.get("userId"),
    nextStatus: formData.get("nextStatus"),
    expectedStatus: formData.get("expectedStatus"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) return;
  if (parsed.data.userId === user.id) return;

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${parsed.data.userId} FOR UPDATE`;
    const target = await tx.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, role: true, status: true, name: true, email: true },
    });
    // Admin accounts are deliberately outside this workspace. A separate,
    // higher-assurance privileged-account recovery process is required.
    if (!target || !["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"].includes(target.role)) return;
    if (target.status === "DELETED" || target.status !== parsed.data.expectedStatus || target.status === parsed.data.nextStatus) return;

    await tx.user.update({ where: { id: target.id }, data: { status: parsed.data.nextStatus } });
    if (parsed.data.nextStatus === "SUSPENDED") {
      await tx.session.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: parsed.data.nextStatus === "SUSPENDED" ? "user.suspended" : "user.reactivated",
        entityType: "User",
        entityId: target.id,
        metadata: { name: target.name, email: target.email, previousStatus: target.status, nextStatus: parsed.data.nextStatus, reason: parsed.data.reason },
      },
    });
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin");
}
