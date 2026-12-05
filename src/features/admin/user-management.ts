import "server-only";

import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;

export async function getAdminUsers(search = "", requestedPage = 1) {
  const term = search.trim().slice(0, 100);
  const where = {
    role: { in: ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"] as const },
    ...(term ? {
      OR: [
        { name: { contains: term, mode: "insensitive" as const } },
        { email: { contains: term, mode: "insensitive" as const } },
        { phone: { contains: term } },
        { provider: { is: { displayName: { contains: term, mode: "insensitive" as const } } } },
        { ownedAgencies: { some: { name: { contains: term, mode: "insensitive" as const } } } },
      ],
    } : {}),
  };
  const total = await prisma.user.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)));

  const users = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true, name: true, email: true, phone: true, role: true, status: true,
      createdAt: true, lastLoginAt: true,
      provider: { select: { displayName: true, verificationStatus: true } },
      ownedAgencies: { select: { name: true, verificationStatus: true }, take: 1 },
      _count: { select: { sessions: true, notifications: true } },
    },
  });

  return { users, total, page, pageCount, pageSize: PAGE_SIZE };
}
