import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;

export async function getAdminAgencies(search = "", requestedPage = 1) {
  const term = search.trim().slice(0, 100);
  const where: Prisma.AgencyWhereInput = term ? { OR: [
    { name: { contains: term, mode: "insensitive" } },
    { slug: { contains: term, mode: "insensitive" } },
    { contactEmail: { contains: term, mode: "insensitive" } },
    { owner: { is: { name: { contains: term, mode: "insensitive" } } } },
    { owner: { is: { email: { contains: term, mode: "insensitive" } } } },
  ] } : {};
  const total = await prisma.agency.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)));
  const agencies = await prisma.agency.findMany({
    where, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    select: {
      id: true, name: true, slug: true, isActive: true, verificationStatus: true,
      contactEmail: true, contactPhone: true, createdAt: true, ratingAvg: true, completedBookings: true,
      owner: { select: { id: true, name: true, email: true, status: true } },
      _count: { select: { members: true, services: true, bookings: true, portfolios: true } },
    },
  });
  return { agencies, total, page, pageCount, pageSize: PAGE_SIZE };
}
