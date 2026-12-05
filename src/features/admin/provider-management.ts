import "server-only";
import { prisma } from "@/lib/prisma";

export async function getAdminProviders(search = "") {
  const term = search.trim().slice(0, 100);
  return prisma.provider.findMany({
    where: term ? { OR: [
      { displayName: { contains: term, mode: "insensitive" } },
      { slug: { contains: term, mode: "insensitive" } },
      { user: { is: { name: { contains: term, mode: "insensitive" } } } },
      { user: { is: { email: { contains: term, mode: "insensitive" } } } },
    ] } : {},
    orderBy: { createdAt: "desc" }, take: 100,
    select: {
      id: true, displayName: true, slug: true, type: true, isActive: true, verificationStatus: true,
      createdAt: true, ratingAvg: true, ratingCount: true, completedBookings: true,
      user: { select: { id: true, name: true, email: true, status: true, phone: true } },
      _count: { select: { services: true, bookings: true, portfolios: true } },
    },
  });
}
