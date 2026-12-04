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

export async function getRecentFraudSignals() {
  return prisma.auditLog.findMany({
    where: {
      action: {
        in: [
          "booking.abuse.blocked",
          "messaging.off_platform_blocked",
          "payment.checkout_rate_limited",
          "messaging.off_platform_edit_blocked",
          "dispute.off_platform_contact_blocked",
          "payout.gateway_response_mismatch",
          "payment.refund.gateway_failed",
          "booking.completion_financial_mismatch",
        ],
      },
    },
    take: 100,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      metadata: true,
      ipAddress: true,
      createdAt: true,
      actor: { select: { name: true, email: true, role: true } },
    },
  });
}
