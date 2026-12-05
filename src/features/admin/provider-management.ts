import "server-only";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;

export async function getAdminProviders(search = "", requestedPage = 1) {
  const term = search.trim().slice(0, 100);
  const where = term ? { OR: [
    { displayName: { contains: term, mode: "insensitive" as const } },
    { slug: { contains: term, mode: "insensitive" as const } },
    { user: { is: { name: { contains: term, mode: "insensitive" as const } } } },
    { user: { is: { email: { contains: term, mode: "insensitive" as const } } } },
  ] } : {};
  const total = await prisma.provider.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)));
  const providers = await prisma.provider.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true, displayName: true, slug: true, type: true, isActive: true, verificationStatus: true,
      createdAt: true, ratingAvg: true, ratingCount: true, completedBookings: true,
      user: { select: { id: true, name: true, email: true, status: true, phone: true } },
      _count: { select: { services: true, bookings: true, portfolios: true } },
    },
  });
  return { providers, total, page, pageCount, pageSize: PAGE_SIZE };
}
