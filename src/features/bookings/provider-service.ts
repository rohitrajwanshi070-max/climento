import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { ProviderBookingDecisionInput } from "./provider-schemas";

type DecisionResult = { ok: true } | { ok: false; error: string };

/**
 * A professional can only decide on their own pending booking.
 * Accepting locks both the booking and matching availability row, then checks
 * for another slot-holding booking before reserving the time.
 */
export async function decideProviderBooking(
  userId: string,
  input: ProviderBookingDecisionInput,
): Promise<DecisionResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const ownedBooking = await tx.booking.findFirst({
        where: { id: input.bookingId, provider: { userId } },
        select: { id: true },
      });
      if (!ownedBooking) return { ok: false as const, error: "Booking not found or it does not belong to your professional account." };

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${ownedBooking.id} FOR UPDATE`);

      const booking = await tx.booking.findFirst({
        where: { id: ownedBooking.id, provider: { userId } },
        select: {
          id: true, providerId: true, status: true, startAt: true, endAt: true,
          provider: { select: { isActive: true } },
        },
      });
      if (!booking || !booking.providerId || !booking.provider?.isActive) {
        return { ok: false as const, error: "This professional account is not active." };
      }
      if (booking.status !== "PENDING") {
        return { ok: false as const, error: "This request has already been processed. Refresh your inbox to see its latest status." };
      }

      if (input.decision === "REJECT") {
        await tx.booking.update({
          where: { id: booking.id },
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
        return { ok: true as const };
      }

      const matchingSlot = await tx.availability.findFirst({
        where: {
          providerId: booking.providerId,
          startsAt: booking.startAt,
          endsAt: booking.endAt,
          status: "AVAILABLE",
        },
        select: { id: true },
      });
      if (!matchingSlot) {
        return { ok: false as const, error: "The original availability slot is no longer available. Please contact the customer." };
      }

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${matchingSlot.id} FOR UPDATE`);

      const slot = await tx.availability.findFirst({
        where: { id: matchingSlot.id, providerId: booking.providerId, status: "AVAILABLE" },
        select: { id: true },
      });
      if (!slot) return { ok: false as const, error: "Another booking has already reserved this time." };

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

      const competingRequests = await tx.booking.findMany({
        where: {
          id: { not: booking.id },
          providerId: booking.providerId,
          status: "PENDING",
          startAt: { lt: booking.endAt },
          endAt: { gt: booking.startAt },
        },
        select: { id: true },
      });

      if (competingRequests.length) {
        const rejectedAt = new Date();
        const competingIds = competingRequests.map((request) => request.id);
        await tx.booking.updateMany({
          where: { id: { in: competingIds }, status: "PENDING" },
          data: { status: "REJECTED", rejectedAt },
        });
        await tx.bookingHistory.createMany({
          data: competingIds.map((bookingId) => ({
            bookingId,
            fromStatus: "PENDING" as const,
            toStatus: "REJECTED" as const,
            actorId: userId,
            note: "Another customer request for this time was accepted",
          })),
        });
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

      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] provider decision failed", error);
    return { ok: false, error: "We couldn't update this booking right now. Please refresh and try again." };
  }
}
