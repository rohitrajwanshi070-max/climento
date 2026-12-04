import "server-only";
import { prisma } from "@/lib/prisma";
import { getBookingTrend } from "@/features/analytics/booking-trends";
import { getRevenueTrend } from "@/features/analytics/revenue-trends";

export interface ProviderDashboardData {
  profileExists: boolean;
  displayName: string;
  headline: string | null;
  bio: string | null;
  websiteUrl: string | null;
  contactPhone: string | null;
  experienceYears: number;
  verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
  totalServices: number;
  publishedServices: number;
  draftServices: number;
  portfolioItems: number;
  upcomingBookings: number;
  pendingBookingRequests: number;
  availableSlots: number;
  completedLast30Days: number;
  cancelledBookings: number;
  startingPrice: string | null;
  bookingTrend: Awaited<ReturnType<typeof getBookingTrend>>;
  revenueTrend: Awaited<ReturnType<typeof getRevenueTrend>>;
}

const EMPTY: ProviderDashboardData = {
  profileExists: false,
  displayName: "",
  headline: null,
  bio: null,
  websiteUrl: null,
  contactPhone: null,
  experienceYears: 0,
  verificationStatus: "UNVERIFIED",
  totalServices: 0,
  publishedServices: 0,
  draftServices: 0,
  portfolioItems: 0,
  upcomingBookings: 0,
  pendingBookingRequests: 0,
  availableSlots: 0,
  completedLast30Days: 0,
  cancelledBookings: 0,
  startingPrice: null,
  bookingTrend: [],
  revenueTrend: [],
};

/** Loads dashboard metrics only for the authenticated professional. */
export async function getProviderDashboardData(userId: string): Promise<ProviderDashboardData> {
  const provider = await prisma.provider.findUnique({
    where: { userId },
    select: {
      id: true,
      displayName: true,
      headline: true,
      bio: true,
      websiteUrl: true,
      contactPhone: true,
      experienceYears: true,
      verificationStatus: true,
      startingPrice: true,
      _count: {
        select: {
          services: true,
          portfolios: true,
          bookings: true,
        },
      },
    },
  });

  if (!provider) return EMPTY;

  const bookingTrendPromise = getBookingTrend({ providerId: provider.id });
  const revenueTrendPromise = getRevenueTrend({ providerId: provider.id });
  const now = new Date();
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [publishedServices, draftServices, upcomingBookings, pendingBookingRequests, availableSlots, completedLast30Days, cancelledBookings, bookingTrend, revenueTrend] = await Promise.all([
    prisma.service.count({ where: { providerId: provider.id, status: "PUBLISHED" } }),
    prisma.service.count({ where: { providerId: provider.id, status: "DRAFT" } }),
    prisma.booking.count({
      where: {
        providerId: provider.id,
        startAt: { gte: now },
        status: { in: ["PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
      },
    }),
    prisma.booking.count({ where: { providerId: provider.id, status: "PENDING" } }),
    prisma.availability.count({
      where: { providerId: provider.id, status: "AVAILABLE", startsAt: { gte: now } },
    }),
    prisma.booking.count({ where: { providerId: provider.id, status: "COMPLETED", updatedAt: { gte: last30Days } } }),
    prisma.booking.count({ where: { providerId: provider.id, status: "CANCELLED" } }),
    bookingTrendPromise,
    revenueTrendPromise,
  ]);

  return {
    profileExists: true,
    displayName: provider.displayName,
    headline: provider.headline,
    bio: provider.bio,
    websiteUrl: provider.websiteUrl,
    contactPhone: provider.contactPhone,
    experienceYears: provider.experienceYears,
    verificationStatus: provider.verificationStatus,
    totalServices: provider._count.services,
    publishedServices,
    draftServices,
    portfolioItems: provider._count.portfolios,
    upcomingBookings,
    pendingBookingRequests,
    availableSlots,
    completedLast30Days,
    cancelledBookings,
    startingPrice: provider.startingPrice?.toString() ?? null,
    bookingTrend,
    revenueTrend,
  };
}
