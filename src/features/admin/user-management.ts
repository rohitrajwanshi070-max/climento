import "server-only";

import { prisma } from "@/lib/prisma";

export async function getAdminUsers(search = "") {
  const term = search.trim().slice(0, 100);
  return prisma.user.findMany({
    where: {
      role: { in: ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"] },
      ...(term ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
          { phone: { contains: term } },
          { provider: { is: { displayName: { contains: term, mode: "insensitive" } } } },
          { ownedAgencies: { some: { name: { contains: term, mode: "insensitive" } } } },
        ],
      } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, name: true, email: true, phone: true, role: true, status: true,
      createdAt: true, lastLoginAt: true,
      provider: { select: { displayName: true, verificationStatus: true } },
      ownedAgencies: { select: { name: true, verificationStatus: true }, take: 1 },
      _count: { select: { sessions: true, bookings: true, notifications: true } },
    },
  });
}
