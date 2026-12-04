import "server-only";
import { prisma } from "@/lib/prisma";

const PAYMENT_STATES_NEEDING_REVIEW = ["CREATED", "PENDING", "AUTHORIZED", "CAPTURED", "PARTIALLY_REFUNDED"] as const;

export async function getCustomerBookingDetails(userId: string, bookingId: string) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, customer: { userId } },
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
      depositAmount: true,
      amountPaid: true,
      currency: true,
      cancellationReason: true,
      cancelledAt: true,
      createdAt: true,
      updatedAt: true,
      service: { select: { title: true } },
      review: { select: { id: true, rating: true, title: true, body: true, status: true, createdAt: true } },
      disputes: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, reason: true, description: true, status: true, resolution: true, createdAt: true, updatedAt: true, messages: { orderBy: { createdAt: "asc" }, take: 50, select: { id: true, body: true, evidenceNotes: true, createdAt: true, author: { select: { name: true, role: true } } } }, evidence: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, format: true, sizeBytes: true, createdAt: true, uploadedBy: { select: { name: true } } } } } },
      servicePackage: { select: { name: true } },
      provider: { select: { displayName: true, slug: true, contactPhone: true, availability: { where: { status: "AVAILABLE", startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" }, take: 30, select: { id: true, startsAt: true, endsAt: true } } } },
      agency: { select: { name: true, slug: true, contactPhone: true } },
      payments: { select: { id: true, status: true, amount: true, kind: true, createdAt: true, refunds: { orderBy: { createdAt: "desc" }, select: { id: true, amount: true, status: true, reason: true, createdAt: true } } } },
      rescheduleRequests: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, status: true, proposedStartAt: true, proposedEndAt: true, message: true, createdAt: true } },
      history: {
        orderBy: { createdAt: "asc" },
        select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true },
      },
    },
  });

  if (!booking) return null;

  const hasPaymentNeedingReview = booking.payments.some((payment) =>
    PAYMENT_STATES_NEEDING_REVIEW.includes(payment.status as (typeof PAYMENT_STATES_NEEDING_REVIEW)[number]),
  );
  const pendingReschedule = booking.rescheduleRequests[0]?.status === "PENDING";
  const bookingDuration = booking.endAt.getTime() - booking.startAt.getTime();
  const availableRescheduleSlots = (booking.provider?.availability ?? []).filter((slot) => slot.startsAt.getTime() !== booking.startAt.getTime() && slot.endsAt.getTime() - slot.startsAt.getTime() === bookingDuration);
  const canReschedule = booking.status === "ACCEPTED" && booking.startAt > new Date() && !hasPaymentNeedingReview && Number(booking.amountPaid.toString()) === 0 && !pendingReschedule && availableRescheduleSlots.length > 0;
  const canCancel =
    (booking.status === "PENDING" || booking.status === "ACCEPTED") &&
    booking.startAt > new Date() &&
    !hasPaymentNeedingReview &&
    Number(booking.amountPaid.toString()) === 0;

  return {
    ...booking,
    totalAmount: booking.totalAmount.toString(),
    depositAmount: booking.depositAmount.toString(),
    amountPaid: booking.amountPaid.toString(),
    payments: booking.payments.map((payment) => ({
      ...payment,
      amount: payment.amount.toString(),
      refunds: payment.refunds.map((refund) => ({ ...refund, amount: refund.amount.toString() })),
    })),
    canCancel,
    canReschedule,
    canOpenDispute: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "REFUNDED", "REFUND_PENDING"].includes(booking.status),
    canReview: booking.status === "COMPLETED" && !booking.review,
    availableRescheduleSlots,
    latestRescheduleRequest: booking.rescheduleRequests[0] ?? null,
    professionalName: booking.provider?.displayName ?? booking.agency?.name ?? "Creative professional",
    professionalSlug: booking.provider?.slug ?? booking.agency?.slug ?? null,
    professionalPhone: booking.provider?.contactPhone ?? booking.agency?.contactPhone ?? null,
  };
}
