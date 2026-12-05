import "server-only";
import type { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const bookingStatuses: BookingStatus[] = ["PENDING", "ACCEPTED", "REJECTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "DISPUTED", "REFUND_PENDING", "REFUNDED"];

export function isBookingStatus(value: string): value is BookingStatus {
  return bookingStatuses.includes(value as BookingStatus);
}

export async function getAdminBookings(input: { search?: string; status?: BookingStatus }) {
  const term = (input.search ?? "").trim().slice(0, 100);
  return prisma.booking.findMany({
    where: {
      ...(input.status ? { status: input.status } : {}),
      ...(term ? { OR: [
        { reference: { contains: term, mode: "insensitive" } },
        { eventName: { contains: term, mode: "insensitive" } },
        { venueName: { contains: term, mode: "insensitive" } },
        { customer: { is: { user: { is: { name: { contains: term, mode: "insensitive" } } } } } },
        { customer: { is: { user: { is: { email: { contains: term, mode: "insensitive" } } } } } },
        { provider: { is: { displayName: { contains: term, mode: "insensitive" } } } },
        { agency: { is: { name: { contains: term, mode: "insensitive" } } } },
      ] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, reference: true, status: true, eventName: true, venueName: true,
      startAt: true, endAt: true, totalAmount: true, amountPaid: true, currency: true,
      cancellationReason: true, cancelledAt: true, rescheduleCount: true, createdAt: true,
      customer: { select: { user: { select: { name: true, email: true, status: true } } } },
      provider: { select: { displayName: true, user: { select: { status: true } } } },
      agency: { select: { name: true, owner: { select: { status: true } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 3, select: { status: true, amount: true, amountRefunded: true, createdAt: true } },
      refunds: { orderBy: { createdAt: "desc" }, take: 3, select: { status: true, amount: true, createdAt: true } },
      rescheduleRequests: { where: { status: "PENDING" }, take: 3, select: { id: true, proposedStartAt: true, proposedEndAt: true, message: true, requestedById: true } },
      history: { orderBy: { createdAt: "desc" }, take: 3, select: { fromStatus: true, toStatus: true, note: true, createdAt: true } },
      _count: { select: { disputes: true, tickets: true } },
    },
  });
}
