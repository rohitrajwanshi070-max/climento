import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { agencyMemberCan } from "@/lib/permissions";
import { BOOKING_PAYMENT_REVIEW_STATUSES, hasPositiveBookingPayment } from "@/lib/booking-payment-safety";
import { releaseBookingPromotion } from "./promotion";
import type { PartnerBookingCancellationInput } from "./partner-cancellation-schemas";

type Result = { ok: true } | { ok: false; error: string };

/** A professional or authorised agency manager can cancel a future, unpaid accepted booking.
 * Paid/in-flight payments are deliberately routed to support for gateway/refund review.
 */
export async function cancelPartnerBooking(userId: string, input: PartnerBookingCancellationInput): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      const initial = await tx.booking.findFirst({
        where: {
          id: input.bookingId,
          OR: [
            { provider: { userId } },
            { agency: { OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE" } } }] } },
          ],
        },
        select: {
          id: true, providerId: true, agencyId: true, status: true, startAt: true, endAt: true, amountPaid: true,
          provider: { select: { userId: true } },
          agency: { select: { id: true, ownerId: true, members: { where: { userId, status: "ACTIVE" }, take: 1, select: { id: true, role: true, status: true, permissions: true } } } },
          customer: { select: { userId: true } },
        },
      });
      if (!initial) return { ok: false as const, error: "Booking not found in your professional or agency workspace." };
      if (initial.status !== "ACCEPTED") return { ok: false as const, error: "Only accepted bookings can be cancelled here. Decline pending requests from the booking inbox." };
      if (initial.startAt <= new Date()) return { ok: false as const, error: "An event that has started cannot be cancelled online. Contact Climento support." };

      if (initial.providerId) {
        if (initial.provider?.userId !== userId) return { ok: false as const, error: "This booking does not belong to your professional account." };
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Provider" WHERE "id" = ${initial.providerId} FOR UPDATE`);
      } else if (initial.agencyId && initial.agency) {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${initial.agencyId} AND "isActive" = TRUE FOR UPDATE`);
        const agency = await tx.agency.findFirst({ where: { id: initial.agencyId, isActive: true }, select: { id: true, ownerId: true } });
        if (!agency) return { ok: false as const, error: "This agency is no longer active." };
        if (agency.ownerId !== userId) {
          const member = initial.agency.members[0];
          if (!member) return { ok: false as const, error: "You do not have permission to cancel this agency booking." };
          await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "AgencyMember" WHERE "id" = ${member.id} FOR UPDATE`);
          const currentMember = await tx.agencyMember.findFirst({ where: { id: member.id, agencyId: agency.id, userId, status: "ACTIVE" }, select: { id: true, agencyId: true, role: true, status: true, permissions: true } });
          if (!currentMember || !agencyMemberCan(currentMember, agency.id, "agency.bookings.assign")) return { ok: false as const, error: "Your agency booking permission has changed. Ask the owner for access." };
        }
      } else return { ok: false as const, error: "This booking has no active professional workspace." };

      const payment = await tx.payment.findFirst({
        where: { bookingId: initial.id, status: { in: [...BOOKING_PAYMENT_REVIEW_STATUSES] } },
        select: { id: true },
      });
      if (payment || hasPositiveBookingPayment(initial.amountPaid.toString())) {
        return { ok: false as const, error: "A payment is recorded or in progress. Contact Climento support so cancellation and any refund are reconciled safely." };
      }

      const availability = await tx.availability.findFirst({
        where: {
          ...(initial.providerId ? { providerId: initial.providerId } : { agencyId: initial.agencyId! }),
          startsAt: initial.startAt, endsAt: initial.endAt, status: "BOOKED",
        },
        select: { id: true },
      });
      if (!availability) return { ok: false as const, error: "The reserved calendar slot could not be found. Contact support; no booking changes were made." };
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${availability.id} FOR UPDATE`);
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initial.id} FOR UPDATE`);

      const current = await tx.booking.findFirst({
        where: { id: initial.id, status: "ACCEPTED" },
        select: { id: true, status: true, startAt: true, amountPaid: true },
      });
      if (!current || current.startAt <= new Date()) return { ok: false as const, error: "This booking changed while cancellation was being processed. Refresh and try again." };
      if (hasPositiveBookingPayment(current.amountPaid.toString())) return { ok: false as const, error: "A payment was recorded. Contact support for a safe cancellation and refund review." };
      const paymentAfterLock = await tx.payment.findFirst({ where: { bookingId: current.id, status: { in: [...BOOKING_PAYMENT_REVIEW_STATUSES] } }, select: { id: true } });
      if (paymentAfterLock) return { ok: false as const, error: "A payment was started. Contact support for a safe cancellation and refund review." };
      const lockedSlot = await tx.availability.findFirst({ where: { id: availability.id, status: "BOOKED" }, select: { id: true } });
      if (!lockedSlot) return { ok: false as const, error: "The reserved time changed. Contact support; no cancellation was made." };

      const now = new Date();
      await tx.booking.update({
        where: { id: current.id },
        data: {
          status: "CANCELLED", cancelledAt: now, cancelledById: userId, cancellationReason: input.reason,
          history: { create: { fromStatus: "ACCEPTED", toStatus: "CANCELLED", actorId: userId, note: "Booking cancelled by professional or authorised agency manager", metadata: { reason: input.reason } } },
        },
      });
      await tx.availability.update({ where: { id: availability.id }, data: { status: "AVAILABLE" } });
      await releaseBookingPromotion(tx, current.id);
      await tx.rescheduleRequest.updateMany({ where: { bookingId: current.id, status: "PENDING" }, data: { status: "CANCELLED", reviewedAt: now, reviewedById: userId } });
      await createInAppNotification(tx, {
        userId: initial.customer.userId, type: "BOOKING_CANCELLED",
        title: "Your booking was cancelled by the professional",
        body: "The professional or agency cancelled the booking. Contact Climento support if you need help finding an alternative.",
        link: "/customer/bookings/" + current.id,
      });
      await tx.auditLog.create({
        data: { actorId: userId, action: "booking.partner.cancel", entityType: "Booking", entityId: current.id, metadata: { fromStatus: "ACCEPTED", toStatus: "CANCELLED", reason: input.reason, releasedAvailabilityId: availability.id } },
      });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] partner cancellation failed", error);
    return { ok: false, error: "We couldn't cancel this booking right now. Refresh and try again." };
  }
}
