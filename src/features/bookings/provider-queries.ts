import "server-only";
import { prisma } from "@/lib/prisma";

export async function getProviderBookings(userId: string) {
  const rows = await prisma.booking.findMany({
    where: { provider: { userId } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 50,
    select: {
      id: true,
      reference: true,
      status: true,
      eventName: true,
      eventNotes: true,
      guestCount: true,
      startAt: true,
      endAt: true,
      venueName: true,
      venueAddress: true,
      totalAmount: true,
      createdAt: true,
      service: { select: { title: true } },
      servicePackage: { select: { name: true } },
      customer: { select: { user: { select: { name: true } } } },
    },
  });

  return rows.map((booking) => ({
    ...booking,
    totalAmount: booking.totalAmount.toString(),
    customerName: booking.customer.user.name,
  }));
}


export async function getProviderRescheduleRequests(userId: string) {
  return prisma.rescheduleRequest.findMany({
    where: { status: "PENDING", booking: { provider: { userId } } },
    orderBy: { createdAt: "asc" },
    take: 50,
    select: {
      id: true,
      proposedStartAt: true,
      proposedEndAt: true,
      previousStartAt: true,
      previousEndAt: true,
      message: true,
      createdAt: true,
      booking: { select: { id: true, reference: true, eventName: true, customer: { select: { user: { select: { name: true } } } }, service: { select: { title: true } } } },
    },
  });
}
