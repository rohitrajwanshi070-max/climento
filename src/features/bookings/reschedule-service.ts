import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import type { CustomerRescheduleRequestInput } from "./reschedule-schemas";

type Result = { ok: true } | { ok: false; error: string };

const PAYMENT_REVIEW_STATES = ["CREATED", "PENDING", "AUTHORIZED", "CAPTURED", "PARTIALLY_REFUNDED"] as const;

export async function createCustomerRescheduleRequest(userId: string, input: CustomerRescheduleRequestInput): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Read first to identify the professional and the matching slot. Locks are
      // acquired below in the shared Availability -> Booking order used by
      // acceptance and cancellation, preventing cross-workflow deadlocks.
      let booking = await tx.booking.findFirst({
        where: { id: input.bookingId, customer: { userId } },
        select: { id: true, reference: true, providerId: true, status: true, startAt: true, endAt: true, amountPaid: true, provider: { select: { userId: true } } },
      });
      if (!booking || !booking.providerId || !booking.provider) return { ok: false as const, error: "This booking cannot be rescheduled online." };
      const originalStartAt = booking.startAt;
      const originalEndAt = booking.endAt;
      if (booking.status !== "ACCEPTED" || booking.startAt <= new Date()) return { ok: false as const, error: "Only future accepted bookings can be rescheduled online." };
      if (Number(booking.amountPaid.toString()) > 0) return { ok: false as const, error: "A payment is recorded for this booking. Please contact support for a safe reschedule." };
      const payment = await tx.payment.findFirst({ where: { bookingId: booking.id, status: { in: [...PAYMENT_REVIEW_STATES] } }, select: { id: true } });
      if (payment) return { ok: false as const, error: "A payment is in progress or recorded. Please contact support to reschedule safely." };
      const existing = await tx.rescheduleRequest.findFirst({ where: { bookingId: booking.id, status: "PENDING" }, select: { id: true } });
      if (existing) return { ok: false as const, error: "You already have a reschedule request awaiting the professional's decision." };

      const slot = await tx.availability.findFirst({ where: { id: input.availabilitySlotId, providerId: booking.providerId, status: "AVAILABLE", startsAt: { gt: new Date() } }, select: { id: true, startsAt: true, endsAt: true } });
      if (!slot) return { ok: false as const, error: "That time slot is no longer available. Refresh and choose another." };
      if (slot.startsAt.getTime() === booking.startAt.getTime()) return { ok: false as const, error: "Choose a different time from your current booking." };
      if (slot.endsAt.getTime() - slot.startsAt.getTime() !== booking.endAt.getTime() - booking.startAt.getTime()) return { ok: false as const, error: "Choose a slot with the same duration as your current booking." };

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${slot.id} FOR UPDATE`);
      const lockedSlot = await tx.availability.findFirst({ where: { id: slot.id, status: "AVAILABLE", startsAt: { gt: new Date() } }, select: { id: true, startsAt: true, endsAt: true } });
      if (!lockedSlot) return { ok: false as const, error: "That time was just taken. Please choose another slot." };

      // Match the lock order used by booking acceptance and cancellation:
      // Availability first, then Booking. Re-read all mutable booking/payment
      // state after acquiring the lock so a concurrent cancellation or payment
      // cannot leave a stale reschedule request behind.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${input.bookingId} FOR UPDATE`);
      booking = await tx.booking.findFirst({
        where: { id: input.bookingId, customer: { userId } },
        select: { id: true, reference: true, providerId: true, status: true, startAt: true, endAt: true, amountPaid: true, provider: { select: { userId: true } } },
      });
      if (!booking || !booking.providerId || !booking.provider || booking.status !== "ACCEPTED" || booking.startAt <= new Date() || booking.startAt.getTime() !== originalStartAt.getTime() || booking.endAt.getTime() !== originalEndAt.getTime() || Number(booking.amountPaid.toString()) > 0) {
        return { ok: false as const, error: "This booking changed while you were choosing a new time. Refresh and try again." };
      }
      const paymentAfterLock = await tx.payment.findFirst({ where: { bookingId: booking.id, status: { in: [...PAYMENT_REVIEW_STATES] } }, select: { id: true } });
      if (paymentAfterLock) return { ok: false as const, error: "A payment is in progress or recorded. Please contact support to reschedule safely." };
      const pendingAfterLock = await tx.rescheduleRequest.findFirst({ where: { bookingId: booking.id, status: "PENDING" }, select: { id: true } });
      if (pendingAfterLock) return { ok: false as const, error: "You already have a reschedule request awaiting the professional's decision." };

      const conflict = await tx.booking.findFirst({ where: { id: { not: booking.id }, providerId: booking.providerId, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: lockedSlot.endsAt }, endAt: { gt: lockedSlot.startsAt } }, select: { id: true } });
      if (conflict) return { ok: false as const, error: "That time is already reserved. Please choose another slot." };

      await tx.rescheduleRequest.create({ data: {
        bookingId: booking.id, requestedById: userId, proposedAvailabilityId: lockedSlot.id,
        previousStartAt: booking.startAt, previousEndAt: booking.endAt,
        proposedStartAt: lockedSlot.startsAt, proposedEndAt: lockedSlot.endsAt,
        message: input.message || null,
      } });
      await createInAppNotification(tx, { userId: booking.provider.userId, type: "BOOKING_RESCHEDULED", title: "Reschedule request received", body: `The customer has requested a new time for booking ${booking.reference}.`, link: "/provider/bookings" });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] reschedule request failed", error);
    return { ok: false, error: "We couldn't submit your reschedule request. Please refresh and try again." };
  }
}

export async function decideRescheduleRequest(userId: string, requestId: string, decision: "APPROVE" | "REJECT"): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      const request = await tx.rescheduleRequest.findFirst({
        where: { id: requestId, booking: { provider: { userId } } },
        select: { id: true, status: true, proposedAvailabilityId: true, proposedStartAt: true, proposedEndAt: true, previousStartAt: true, previousEndAt: true, booking: { select: { id: true, reference: true, providerId: true, status: true, amountPaid: true, customer: { select: { userId: true } } } } },
      });
      if (!request || !request.booking.providerId) return { ok: false as const, error: "Reschedule request not found for your account." };
      if (request.status !== "PENDING") return { ok: false as const, error: "This reschedule request has already been processed." };
      if (request.booking.status !== "ACCEPTED") return { ok: false as const, error: "This booking is no longer eligible for rescheduling." };

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "RescheduleRequest" WHERE "id" = ${request.id} FOR UPDATE`);
      const currentRequest = await tx.rescheduleRequest.findFirst({ where: { id: request.id, status: "PENDING" }, select: { id: true } });
      if (!currentRequest) return { ok: false as const, error: "This request has already been processed." };

      if (decision === "REJECT") {
        await tx.rescheduleRequest.update({ where: { id: request.id }, data: { status: "REJECTED", reviewedById: userId, reviewedAt: new Date() } });
        await createInAppNotification(tx, { userId: request.booking.customer.userId, type: "BOOKING_RESCHEDULED", title: "Reschedule request declined", body: "The professional could not approve the requested new time. Your original booking time remains unchanged.", link: `/customer/bookings/${request.booking.id}` });
        return { ok: true as const };
      }

      const oldSlot = await tx.availability.findFirst({ where: { providerId: request.booking.providerId, startsAt: request.previousStartAt, endsAt: request.previousEndAt, status: "BOOKED" }, select: { id: true } });
      if (!oldSlot) return { ok: false as const, error: "The original reserved time could not be found. Please contact support." };
      const lockIds = [oldSlot.id, request.proposedAvailabilityId].sort();
      for (const id of lockIds) await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${id} FOR UPDATE`);
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${request.booking.id} FOR UPDATE`);

      const booking = await tx.booking.findFirst({ where: { id: request.booking.id, provider: { userId }, status: "ACCEPTED" }, select: { id: true, amountPaid: true } });
      const newSlot = await tx.availability.findFirst({ where: { id: request.proposedAvailabilityId, providerId: request.booking.providerId, status: "AVAILABLE", startsAt: { equals: request.proposedStartAt, gt: new Date() }, endsAt: request.proposedEndAt }, select: { id: true } });
      const oldLockedSlot = await tx.availability.findFirst({ where: { id: oldSlot.id, status: "BOOKED" }, select: { id: true } });
      if (!booking || !newSlot || !oldLockedSlot || Number(booking.amountPaid.toString()) > 0) return { ok: false as const, error: "The booking or requested time changed. Refresh the inbox and contact support if needed." };
      const payment = await tx.payment.findFirst({ where: { bookingId: booking.id, status: { in: [...PAYMENT_REVIEW_STATES] } }, select: { id: true } });
      if (payment) return { ok: false as const, error: "A payment is in progress or recorded. Please contact support before changing this booking." };
      const conflict = await tx.booking.findFirst({ where: { id: { not: booking.id }, providerId: request.booking.providerId, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: request.proposedEndAt }, endAt: { gt: request.proposedStartAt } }, select: { id: true } });
      if (conflict) return { ok: false as const, error: "The proposed time is no longer free. Reject this request and ask the customer to choose another slot." };

      const now = new Date();
      await tx.availability.update({ where: { id: oldSlot.id }, data: { status: "AVAILABLE" } });
      await tx.availability.update({ where: { id: newSlot.id }, data: { status: "BOOKED" } });
      await tx.booking.update({ where: { id: booking.id }, data: { startAt: request.proposedStartAt, endAt: request.proposedEndAt, rescheduleCount: { increment: 1 }, history: { create: { fromStatus: "ACCEPTED", toStatus: "ACCEPTED", actorId: userId, note: "Booking rescheduled after professional approval", metadata: { previousStartAt: request.previousStartAt.toISOString(), previousEndAt: request.previousEndAt.toISOString(), newStartAt: request.proposedStartAt.toISOString(), newEndAt: request.proposedEndAt.toISOString() } } } } });
      await tx.rescheduleRequest.update({ where: { id: request.id }, data: { status: "APPROVED", reviewedById: userId, reviewedAt: now } });
      await createInAppNotification(tx, { userId: request.booking.customer.userId, type: "BOOKING_RESCHEDULED", title: "Your booking time was changed", body: "The professional approved your new event time. Your booking details now show the updated schedule.", link: `/customer/bookings/${booking.id}` });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] reschedule decision failed", error);
    return { ok: false, error: "We couldn't process this reschedule request. Please refresh and try again." };
  }
}
