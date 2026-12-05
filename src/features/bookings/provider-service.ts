import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import type { ProviderBookingDecisionInput } from "./provider-schemas";
import { releaseBookingPromotion } from "./promotion";
import { isBookingStartInFuture } from "@/constants/booking";

type DecisionResult = { ok: true } | { ok: false; error: string };

/**
 * A professional can only decide on their own pending booking.
 * Accepting serialises on the availability row first, then locks the booking.
 * This lock order lets competing requests for the same time be resolved without
 * a booking-row/availability-row deadlock.
 */
export async function decideProviderBooking(
  userId: string,
  input: ProviderBookingDecisionInput,
): Promise<DecisionResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const initialBooking = await tx.booking.findFirst({
        where: { id: input.bookingId, provider: { userId } },
        select: {
          id: true,
          providerId: true,
          status: true,
          startAt: true,
          endAt: true,
          provider: { select: { isActive: true } },
          customer: { select: { userId: true } },
        },
      });
      if (!initialBooking) {
        return { ok: false as const, error: "Booking not found or it does not belong to your professional account." };
      }
      if (!initialBooking.providerId || !initialBooking.provider?.isActive) {
        return { ok: false as const, error: "This professional account is not active." };
      }
      if (initialBooking.status !== "PENDING") {
        return { ok: false as const, error: "This request has already been processed. Refresh your inbox to see its latest status." };
      }

      if (input.decision === "REJECT") {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initialBooking.id} FOR UPDATE`);
        const current = await tx.booking.findFirst({
          where: { id: initialBooking.id, provider: { userId }, status: "PENDING" },
          select: { id: true },
        });
        if (!current) return { ok: false as const, error: "This request has already been processed." };

        await tx.booking.update({
          where: { id: current.id },
          data: {
            status: "REJECTED",
            rejectedAt: new Date(),
            history: {
              create: {
                fromStatus: "PENDING",
                toStatus: "REJECTED",
                actorId: userId,
                note: "Booking request rejected by professional",
              },
            },
          },
        });
        await releaseBookingPromotion(tx, current.id);
        await createInAppNotification(tx, {
          userId: initialBooking.customer.userId,
          type: "BOOKING_REJECTED",
          title: "Booking request declined",
          body: "The professional could not accept your requested time. You can explore other available professionals.",
          link: `/customer/bookings/${initialBooking.id}`,
        });
        await tx.auditLog.create({ data: {
          actorId: userId, action: "booking.provider.reject", entityType: "Booking", entityId: current.id,
          metadata: { fromStatus: "PENDING", toStatus: "REJECTED", providerId: initialBooking.providerId },
        } });
        return { ok: true as const };
      }

      if (!isBookingStartInFuture(initialBooking.startAt)) {
        return { ok: false as const, error: "This event time has already started. The request can no longer be accepted online." };
      }

      // Serialize every acceptance for this provider, not just an identical slot row.
      // Two overlapping calendar slots can be different Availability records; locking
      // the provider prevents concurrent transactions from both passing the overlap query.
      const providerLock = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM "Provider" WHERE "id" = ${initialBooking.providerId} AND "isActive" = TRUE FOR UPDATE
      `);
      if (!providerLock.length) return { ok: false as const, error: "This professional account is no longer active." };

      const matchingSlot = await tx.availability.findFirst({
        where: {
          providerId: initialBooking.providerId,
          startsAt: initialBooking.startAt,
          endsAt: initialBooking.endAt,
          status: "AVAILABLE",
        },
        select: { id: true },
      });
      if (!matchingSlot) {
        return { ok: false as const, error: "The original availability slot is no longer available. Please contact the customer." };
      }

      // Every acceptance for this exact slot obtains this lock before locking a booking row.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${matchingSlot.id} FOR UPDATE`);

      const slot = await tx.availability.findFirst({
        where: { id: matchingSlot.id, providerId: initialBooking.providerId, status: "AVAILABLE" },
        select: { id: true },
      });
      if (!slot) return { ok: false as const, error: "Another booking has already reserved this time." };

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initialBooking.id} FOR UPDATE`);
      const booking = await tx.booking.findFirst({
        where: { id: initialBooking.id, provider: { userId }, status: "PENDING" },
        select: { id: true, providerId: true, startAt: true, endAt: true },
      });
      if (!booking || booking.providerId !== initialBooking.providerId) {
        return { ok: false as const, error: "This request has already been processed. Refresh your inbox." };
      }

      if (!isBookingStartInFuture(booking.startAt)) {
        return { ok: false as const, error: "This event time has already started. The request can no longer be accepted online." };
      }

      const conflict = await tx.booking.findFirst({
        where: {
          id: { not: booking.id },
          providerId: booking.providerId,
          status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
          startAt: { lt: booking.endAt },
          endAt: { gt: booking.startAt },
        },
        select: { id: true },
      });
      if (conflict) {
        return { ok: false as const, error: "This time is already reserved by another accepted booking." };
      }

      // Only one customer can win a slot. Other pending requests for the same
      // overlapping time are automatically rejected and get their own history.
      const competingRequests = await tx.booking.findMany({
        where: {
          id: { not: booking.id },
          providerId: booking.providerId,
          status: "PENDING",
          startAt: { lt: booking.endAt },
          endAt: { gt: booking.startAt },
        },
        select: { id: true, customer: { select: { userId: true } } },
      });

      if (competingRequests.length) {
        const rejectedAt = new Date();
        const competingIds = competingRequests.map((request) => request.id);
        // UPDATE ... RETURNING is the source of truth: only rows that were
        // still PENDING receive a rejection history entry or customer notice.
        const rejectedRows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          UPDATE "Booking"
          SET "status" = 'REJECTED', "rejectedAt" = ${rejectedAt}, "updatedAt" = ${rejectedAt}
          WHERE "id" IN (${Prisma.join(competingIds)}) AND "status" = 'PENDING'
          RETURNING "id"
        `);
        const rejectedIds = rejectedRows.map((row) => row.id);
        if (rejectedIds.length) {
          for (const rejectedId of rejectedIds) await releaseBookingPromotion(tx, rejectedId);
          await tx.bookingHistory.createMany({
            data: rejectedIds.map((bookingId) => ({
              bookingId,
              fromStatus: "PENDING" as const,
              toStatus: "REJECTED" as const,
              actorId: userId,
              note: "Another customer request for this time was accepted",
            })),
          });
          const rejectedRequests = await tx.booking.findMany({
            where: { id: { in: rejectedIds } },
            select: { id: true, customer: { select: { userId: true } } },
          });
          for (const request of rejectedRequests) {
            await createInAppNotification(tx, {
              userId: request.customer.userId,
              type: "BOOKING_REJECTED",
              title: "Time slot no longer available",
              body: "Another request for this time was accepted by the professional. Please choose another available time.",
              link: `/customer/bookings/${request.id}`,
            });
          }
        }
      }

      const now = new Date();
      await tx.availability.update({
        where: { id: slot.id },
        data: { status: "BOOKED" },
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "ACCEPTED",
          acceptedAt: now,
          history: {
            create: {
              fromStatus: "PENDING",
              toStatus: "ACCEPTED",
              actorId: userId,
              note: "Booking request accepted by professional; awaiting deposit verification",
            },
          },
        },
      });

      await createInAppNotification(tx, {
        userId: initialBooking.customer.userId,
        type: "BOOKING_ACCEPTED",
        title: "Your booking request was accepted",
        body: "The professional accepted your request. Check your booking details for the next steps.",
        link: `/customer/bookings/${booking.id}`,
      });
      await tx.auditLog.create({ data: {
        actorId: userId, action: "booking.provider.accept", entityType: "Booking", entityId: booking.id,
        metadata: { fromStatus: "PENDING", toStatus: "ACCEPTED", providerId: booking.providerId, availabilityId: slot.id, rejectedCompetingRequests: competingRequests.length },
      } });

      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] provider decision failed", error);
    return { ok: false, error: "We couldn't update this booking right now. Please refresh and try again." };
  }
}
