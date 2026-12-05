import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;

export async function getAdminUsers(search = "", requestedPage = 1) {
  const term = search.trim().slice(0, 100);
  const where: Prisma.UserWhereInput = {
    role: { in: ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"] },
    ...(term ? {
      OR: [
        { name: { contains: term, mode: "insensitive" as const } },
        { email: { contains: term, mode: "insensitive" as const } },
        { phone: { contains: term } },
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
    },
  });

  return { users, total, page, pageCount, pageSize: PAGE_SIZE };
}
