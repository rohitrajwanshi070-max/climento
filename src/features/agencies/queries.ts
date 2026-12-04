import "server-only";
import { prisma } from "@/lib/prisma";
import { getBookingTrend } from "@/features/analytics/booking-trends";
import { getRevenueTrend } from "@/features/analytics/revenue-trends";

export async function getAgencyDashboardData(userId: string) {
  const agency = await prisma.agency.findFirst({
    where: {
      isActive: true,
      OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE" } } }],
    },
    select: {
      id: true, ownerId: true, name: true, slug: true, tagline: true, description: true,
      websiteUrl: true, contactEmail: true, contactPhone: true, addressLine: true,
      verificationStatus: true, ratingAvg: true, ratingCount: true, startingPrice: true,
      _count: { select: { services: true, portfolios: true, bookings: true, members: true } },
      invitations: {
        where: { status: "PENDING", expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, email: true, role: true, expiresAt: true },
      },
      members: {
        where: { status: { in: ["ACTIVE", "INVITED"] } },
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
        take: 30,
        select: {
          id: true, role: true, status: true, title: true, permissions: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
  });
  if (!agency) return null;

  const bookingTrendPromise = getBookingTrend({ agencyId: agency.id });
  const revenueTrendPromise = getRevenueTrend({ agencyId: agency.id });
  const now = new Date();
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [publishedServices, pendingBookings, pendingInvitations, completedLast30Days, cancelledBookings, bookingTrend, revenueTrend] = await Promise.all([
    prisma.service.count({ where: { agencyId: agency.id, status: "PUBLISHED" } }),
    prisma.booking.count({ where: { agencyId: agency.id, status: "PENDING" } }),
    prisma.agencyInvitation.count({ where: { agencyId: agency.id, status: "PENDING", expiresAt: { gt: now } } }),
    prisma.booking.count({ where: { agencyId: agency.id, status: "COMPLETED", updatedAt: { gte: last30Days } } }),
    prisma.booking.count({ where: { agencyId: agency.id, status: "CANCELLED" } }),
    bookingTrendPromise,
    revenueTrendPromise,
  ]);

  return {
    ...agency,
    publishedServices,
    pendingBookings,
    pendingInvitations,
    completedLast30Days,
    cancelledBookings,
    bookingTrend,
    revenueTrend,
    invitations: agency.invitations,
    isOwner: agency.ownerId === userId,
    ratingAvg: agency.ratingAvg.toString(),
    startingPrice: agency.startingPrice?.toString() ?? null,
    members: agency.members.map((member) => ({
      id: member.id, role: member.role, status: member.status, title: member.title, permissions: member.permissions,
      name: member.user.name, email: member.user.email,
    })),
  };
}
