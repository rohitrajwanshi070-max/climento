import "server-only";

import { prisma } from "@/lib/prisma";

export async function getRecentAuditEvents() {
  return prisma.auditLog.findMany({
    take: 100,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      metadata: true,
      createdAt: true,
      actor: { select: { name: true, role: true } },
    },
  });
}
