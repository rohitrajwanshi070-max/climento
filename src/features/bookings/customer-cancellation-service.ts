import "server-only";
import { Prisma } from "@prisma/client";
import { canTransition } from "@/constants/booking";
import { BOOKING_PAYMENT_REVIEW_STATUSES, hasPositiveBookingPayment } from "@/lib/booking-payment-safety";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import type { CustomerBookingCancellationInput } from "./customer-cancellation-schemas";
import { releaseBookingPromotion } from "./promotion";

type CancellationResult = { ok: true } | { ok: false; error: string };

/**
 * Customers may cancel only their own future PENDING or ACCEPTED booking.
 * For an accepted booking, lock the booked availability row before the booking
 * row (the same order used by provider acceptance) and release the slot atomically.
 * Payments that need gateway cancellation/refund must be handled by support until
 * the payment workflow is integrated.
 */
export async function cancelCustomerBooking(
  userId: string,
  input: CustomerBookingCancellationInput,
): Promise<CancellationResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const initial = await tx.booking.findFirst({
        where: { id: input.bookingId, customer: { userId } },
        select: {
          id: true,
          providerId: true,
          agencyId: true,
          status: true,
          startAt: true,
          endAt: true,
          amountPaid: true,
          provider: { select: { userId: true } },
          agency: { select: { ownerId: true } },
        },
      });
      if (!initial) {
        return { ok: false as const, error: "Booking not found in your account." };
      }
      if (!canTransition(initial.status, "CANCELLED") || (initial.status !== "PENDING" && initial.status !== "ACCEPTED")) {
        return { ok: false as const, error: "This booking can no longer be cancelled from your account. Please contact Climento support for help." };
      }
      if (initial.startAt <= new Date()) {
        return { ok: false as const, error: "An event that has already started cannot be cancelled online. Please contact support." };
      }

      const activePayment = await tx.payment.findFirst({
        where: {
          bookingId: initial.id,
          status: { in: [...BOOKING_PAYMENT_REVIEW_STATUSES] },
        },
        select: { id: true },
      });
      if (activePayment || hasPositiveBookingPayment(initial.amountPaid.toString())) {
        return { ok: false as const, error: "This booking has a payment that needs to be checked. Please contact Climento support so the payment or refund is handled safely." };
      }

      let availabilityId: string | null = null;
      if (initial.providerId) {
        // Lock the slot even for a PENDING request. If a provider is accepting it
        // concurrently, both operations serialise on availability before booking.
        const availability = await tx.availability.findFirst({
          where: {
            providerId: initial.providerId,
            startsAt: initial.startAt,
            endsAt: initial.endAt,
            status: { in: ["AVAILABLE", "BOOKED"] },
          },
          select: { id: true },
        });
        if (availability) {
          availabilityId = availability.id;
          await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${availabilityId} FOR UPDATE`);
        } else if (initial.status === "ACCEPTED") {
          return { ok: false as const, error: "We could not safely release the reserved time. Please contact Climento support." };
        }
      } else if (initial.agencyId) {
        const availability = await tx.availability.findFirst({ where: { agencyId: initial.agencyId, startsAt: initial.startAt, endsAt: initial.endAt, status: { in: ["AVAILABLE", "BOOKED"] } }, select: { id: true } });
        if (availability) {
          availabilityId = availability.id;
          await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${availabilityId} FOR UPDATE`);
        } else if (initial.status === "ACCEPTED") {
          return { ok: false as const, error: "We could not safely release the agency reserved time. Please contact Climento support." };
        }
      } else if (initial.status === "ACCEPTED") {
        return { ok: false as const, error: "This booking needs a manual cancellation review. Please contact Climento support." };
      }

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initial.id} FOR UPDATE`);
      const current = await tx.booking.findFirst({
        where: { id: initial.id, customer: { userId } },
        select: { id: true, status: true, startAt: true, amountPaid: true },
      });
      if (!current || !canTransition(current.status, "CANCELLED") || (current.status !== "PENDING" && current.status !== "ACCEPTED")) {
        return { ok: false as const, error: "This booking was updated before your cancellation could be completed. Refresh the page to see its latest status." };
      }
      if (current.startAt <= new Date()) {
        return { ok: false as const, error: "An event that has already started cannot be cancelled online. Please contact support." };
      }
      if (hasPositiveBookingPayment(current.amountPaid.toString())) {
        return { ok: false as const, error: "A payment was recorded for this booking. Please contact Climento support for a safe cancellation and refund review." };
      }
      if (current.status === "ACCEPTED" && !availabilityId) {
        return { ok: false as const, error: "We could not safely release the reserved time. Please contact Climento support." };
      }
      if (availabilityId) {
        const lockedAvailability = await tx.availability.findFirst({
          where: { id: availabilityId, status: current.status === "ACCEPTED" ? "BOOKED" : "AVAILABLE" },
          select: { id: true },
        });
        if (!lockedAvailability) {
          return { ok: false as const, error: "The professional's availability changed. Refresh the page and contact support if this continues." };
        }
      }
      const paymentAfterLock = await tx.payment.findFirst({
        where: {
          bookingId: current.id,
          status: { in: [...BOOKING_PAYMENT_REVIEW_STATUSES] },
        },
        select: { id: true },
      });
      if (paymentAfterLock) {
        return { ok: false as const, error: "A payment was started for this booking. Please contact Climento support so it can be cancelled safely." };
      }

      const now = new Date();
      await tx.booking.update({
        where: { id: current.id },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
          cancelledById: userId,
          cancellationReason: input.reason,
          history: {
            create: {
              fromStatus: current.status,
              toStatus: "CANCELLED",
              actorId: userId,
              note: "Booking cancelled by customer",
              metadata: { reason: input.reason },
            },
          },
        },
      });

      await releaseBookingPromotion(tx, current.id);

      if (availabilityId && current.status === "ACCEPTED") {
        await tx.availability.update({
          where: { id: availabilityId },
          data: { status: "AVAILABLE" },
        });
      }

      await tx.rescheduleRequest.updateMany({
        where: { bookingId: current.id, status: "PENDING" },
        data: { status: "CANCELLED", reviewedAt: now, reviewedById: userId },
      });

      const recipientId = initial.provider?.userId ?? initial.agency?.ownerId;
      if (recipientId) {
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "BOOKING_CANCELLED",
          title: "A customer cancelled a booking",
          body: `The customer cancelled booking ${initial.id}. The time slot has been released when applicable.`,
          link: initial.agencyId ? "/agency/bookings" : "/provider/bookings",
        });
      }
      await tx.auditLog.create({ data: {
        actorId: userId, action: "booking.customer.cancel", entityType: "Booking", entityId: current.id,
        metadata: { fromStatus: current.status, toStatus: "CANCELLED", reason: input.reason, releasedAvailabilityId: availabilityId },
      } });

      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] customer cancellation failed", error);
    return { ok: false, error: "We couldn't cancel this booking right now. Please refresh and try again." };
  }
}
