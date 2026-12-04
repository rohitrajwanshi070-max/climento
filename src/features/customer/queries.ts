import "server-only";
import { prisma } from "@/lib/prisma";

const UPCOMING_STATUSES = ["PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"] as const;

export interface CustomerBookingSummary {
  id: string;
  reference: string;
  status: (typeof UPCOMING_STATUSES)[number] | "REJECTED" | "COMPLETED" | "CANCELLED" | "DISPUTED" | "REFUND_PENDING" | "REFUNDED";
  eventName: string | null;
  startAt: Date;
  totalAmount: string;
  serviceName: string;
  packageName: string;
  professionalName: string;
}

export interface CustomerDashboardData {
  totalBookings: number;
  upcomingCount: number;
  completedCount: number;
  savedProfessionals: number;
  upcomingBookings: CustomerBookingSummary[];
  recentBookings: CustomerBookingSummary[];
}

const EMPTY_DASHBOARD: CustomerDashboardData = {
  totalBookings: 0,
  upcomingCount: 0,
  completedCount: 0,
  savedProfessionals: 0,
  upcomingBookings: [],
  recentBookings: [],
};

const bookingSummarySelect = {
  id: true,
  reference: true,
  status: true,
  eventName: true,
  startAt: true,
  totalAmount: true,
  service: { select: { title: true } },
  servicePackage: { select: { name: true } },
  provider: { select: { displayName: true } },
  agency: { select: { name: true } },
} as const;

function toBookingSummary(booking: {
  id: string;
  reference: string;
  status: CustomerBookingSummary["status"];
  eventName: string | null;
  startAt: Date;
  totalAmount: { toString(): string };
  service: { title: string };
  servicePackage: { name: string };
  provider: { displayName: string } | null;
  agency: { name: string } | null;
}): CustomerBookingSummary {
  return {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    eventName: booking.eventName,
    startAt: booking.startAt,
    totalAmount: booking.totalAmount.toString(),
    serviceName: booking.service.title,
    packageName: booking.servicePackage.name,
    professionalName: booking.provider?.displayName ?? booking.agency?.name ?? "Creative professional",
  };
}

/** Loads only the signed-in customer's own dashboard records. */
export async function getCustomerDashboardData(userId: string): Promise<CustomerDashboardData> {
  const customer = await prisma.customer.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (!customer) return EMPTY_DASHBOARD;

  const now = new Date();
  const [totalBookings, upcomingCount, completedCount, savedProfessionals, upcomingRows, recentRows] =
    await Promise.all([
      prisma.booking.count({ where: { customerId: customer.id } }),
      prisma.booking.count({
        where: { customerId: customer.id, startAt: { gte: now }, status: { in: [...UPCOMING_STATUSES] } },
      }),
      prisma.booking.count({ where: { customerId: customer.id, status: "COMPLETED" } }),
      prisma.favourite.count({ where: { userId } }),
      prisma.booking.findMany({
        where: { customerId: customer.id, startAt: { gte: now }, status: { in: [...UPCOMING_STATUSES] } },
        orderBy: { startAt: "asc" },
        take: 3,
        select: bookingSummarySelect,
      }),
      prisma.booking.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        take: 4,
        select: bookingSummarySelect,
      }),
    ]);

  return {
    totalBookings,
    upcomingCount,
    completedCount,
    savedProfessionals,
    upcomingBookings: upcomingRows.map(toBookingSummary),
    recentBookings: recentRows.map(toBookingSummary),
  };
}
