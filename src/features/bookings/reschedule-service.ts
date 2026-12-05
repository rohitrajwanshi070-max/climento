import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { BOOKING_PAYMENT_REVIEW_STATUSES, hasPositiveBookingPayment } from "@/lib/booking-payment-safety";
import { createInAppNotification } from "@/features/notifications/service";
import { agencyMemberCan } from "@/lib/permissions";
import type { CustomerRescheduleRequestInput } from "./reschedule-schemas";

type Result = { ok: true } | { ok: false; error: string };

export async function createCustomerRescheduleRequest(userId: string, input: CustomerRescheduleRequestInput): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Read first to identify the professional and the matching slot. Locks are
      // acquired below in the shared Availability -> Booking order used by
      // acceptance and cancellation, preventing cross-workflow deadlocks.
      let booking = await tx.booking.findFirst({
        where: { id: input.bookingId, customer: { userId } },
        select: { id: true, reference: true, providerId: true, agencyId: true, status: true, startAt: true, endAt: true, amountPaid: true, provider: { select: { userId: true } }, agency: { select: { ownerId: true } } },
      });
      if (!booking || (!booking.providerId && !booking.agencyId) || (booking.providerId && !booking.provider) || (booking.agencyId && !booking.agency)) return { ok: false as const, error: "This booking cannot be rescheduled online." };
      const isProviderBooking = Boolean(booking.providerId);
      const originalStartAt = booking.startAt;
      const originalEndAt = booking.endAt;
      if (booking.status !== "ACCEPTED" || booking.startAt <= new Date()) return { ok: false as const, error: "Only future accepted bookings can be rescheduled online." };
      if (hasPositiveBookingPayment(booking.amountPaid.toString())) return { ok: false as const, error: "A payment is recorded for this booking. Please contact support for a safe reschedule." };
      const payment = await tx.payment.findFirst({ where: { bookingId: booking.id, status: { in: [...BOOKING_PAYMENT_REVIEW_STATUSES] } }, select: { id: true } });
      if (payment) return { ok: false as const, error: "A payment is in progress or recorded. Please contact support to reschedule safely." };
      const existing = await tx.rescheduleRequest.findFirst({ where: { bookingId: booking.id, status: "PENDING" }, select: { id: true } });
      if (existing) return { ok: false as const, error: "You already have a reschedule request awaiting the professional's decision." };

      // Calendar edits and booking requests share this provider lock. Acquire it
      // before the availability row so a proposed slot cannot be deleted while
      // this reschedule request is being created.
      if (isProviderBooking) await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Provider" WHERE "id" = ${booking.providerId} FOR UPDATE`);
      else await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${booking.agencyId} FOR UPDATE`);
      const slot = await tx.availability.findFirst({ where: { id: input.availabilitySlotId, ...(isProviderBooking ? { providerId: booking.providerId } : { agencyId: booking.agencyId }), status: "AVAILABLE", startsAt: { gt: new Date() } }, select: { id: true, startsAt: true, endsAt: true } });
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
        select: { id: true, reference: true, providerId: true, agencyId: true, status: true, startAt: true, endAt: true, amountPaid: true, provider: { select: { userId: true } }, agency: { select: { ownerId: true } } },
      });
      if (!booking || (!booking.providerId && !booking.agencyId) || (booking.providerId && !booking.provider) || (booking.agencyId && !booking.agency) || booking.status !== "ACCEPTED" || booking.startAt <= new Date() || booking.startAt.getTime() !== originalStartAt.getTime() || booking.endAt.getTime() !== originalEndAt.getTime() || hasPositiveBookingPayment(booking.amountPaid.toString())) {
        return { ok: false as const, error: "This booking changed while you were choosing a new time. Refresh and try again." };
      }
      const paymentAfterLock = await tx.payment.findFirst({ where: { bookingId: booking.id, status: { in: [...BOOKING_PAYMENT_REVIEW_STATUSES] } }, select: { id: true } });
      if (paymentAfterLock) return { ok: false as const, error: "A payment is in progress or recorded. Please contact support to reschedule safely." };
      const pendingAfterLock = await tx.rescheduleRequest.findFirst({ where: { bookingId: booking.id, status: "PENDING" }, select: { id: true } });
      if (pendingAfterLock) return { ok: false as const, error: "You already have a reschedule request awaiting the professional's decision." };

      const conflict = await tx.booking.findFirst({ where: { id: { not: booking.id }, ...(isProviderBooking ? { providerId: booking.providerId } : { agencyId: booking.agencyId }), status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: lockedSlot.endsAt }, endAt: { gt: lockedSlot.startsAt } }, select: { id: true } });
      if (conflict) return { ok: false as const, error: "That time is already reserved. Please choose another slot." };

      const request = await tx.rescheduleRequest.create({ data: {
        bookingId: booking.id, requestedById: userId, proposedAvailabilityId: lockedSlot.id,
        previousStartAt: booking.startAt, previousEndAt: booking.endAt,
        proposedStartAt: lockedSlot.startsAt, proposedEndAt: lockedSlot.endsAt,
        message: input.message || null,
      }, select: { id: true } });
      await tx.auditLog.create({ data: {
        actorId: userId, action: "booking.reschedule.request", entityType: "Booking", entityId: booking.id,
        metadata: { requestId: request.id, previousStartAt: booking.startAt.toISOString(), previousEndAt: booking.endAt.toISOString(), proposedStartAt: lockedSlot.startsAt.toISOString(), proposedEndAt: lockedSlot.endsAt.toISOString() },
      } });
      await createInAppNotification(tx, { userId: booking.provider?.userId ?? booking.agency!.ownerId, type: "BOOKING_RESCHEDULED", title: "Reschedule request received", body: `The customer has requested a new time for booking ${booking.reference}.`, link: isProviderBooking ? "/provider/bookings" : "/agency/bookings" });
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
      const initial = await tx.rescheduleRequest.findFirst({
        where: { id: requestId, OR: [{ booking: { provider: { userId } } }, { booking: { agency: { ownerId: userId } } }, { booking: { agency: { members: { some: { userId, status: "ACTIVE", permissions: { has: "agency.bookings.assign" } } } } } }] },
        select: {
          id: true, status: true, proposedAvailabilityId: true, proposedStartAt: true,
          proposedEndAt: true, previousStartAt: true, previousEndAt: true,
          booking: { select: { id: true, reference: true, providerId: true, agencyId: true, status: true, amountPaid: true, startAt: true, endAt: true, customer: { select: { userId: true } }, agency: { select: { ownerId: true, members: { where: { userId, status: "ACTIVE" }, select: { agencyId: true, status: true, role: true, permissions: true } } } } } },
        },
      });
      if (!initial || (!initial.booking.providerId && !initial.booking.agencyId)) return { ok: false as const, error: "Reschedule request not found for your account." };
      const isProvider = Boolean(initial.booking.providerId);
      const agencyMembership = initial.booking.agency?.members[0];
      const canManageAgency = Boolean(initial.booking.agency && (initial.booking.agency.ownerId === userId || agencyMemberCan(agencyMembership, initial.booking.agencyId!, "agency.bookings.assign")));
      if (!isProvider && !canManageAgency) return { ok: false as const, error: "You do not have permission to manage this agency booking." };
      if (initial.status !== "PENDING") return { ok: false as const, error: "This reschedule request has already been processed." };
      if (initial.booking.status !== "ACCEPTED") return { ok: false as const, error: "This booking is no longer eligible for rescheduling." };

      // Keep the same lock order as customer cancellation and reschedule creation:
      // Availability rows (stable sorted order) -> Booking -> RescheduleRequest.
      // This prevents approval/rejection racing with cancellation and avoids
      // holding a request lock while waiting for a slot that cancellation owns.
      if (decision === "APPROVE") {
        // Serialize approval with provider calendar mutations before locking
        // either availability row (same Provider -> Availability lock order).
        if (isProvider) await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Provider" WHERE "id" = ${initial.booking.providerId} FOR UPDATE`);
        else await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${initial.booking.agencyId} FOR UPDATE`);
        const oldSlot = await tx.availability.findFirst({
          where: { ...(isProvider ? { providerId: initial.booking.providerId } : { agencyId: initial.booking.agencyId }), startsAt: initial.previousStartAt, endsAt: initial.previousEndAt, status: "BOOKED" },
          select: { id: true },
        });
        if (!oldSlot) return { ok: false as const, error: "The original reserved time could not be found. Please contact support." };
        const lockIds = [oldSlot.id, initial.proposedAvailabilityId].sort();
        for (const id of lockIds) {
          await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${id} FOR UPDATE`);
        }
      }

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initial.booking.id} FOR UPDATE`);
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "RescheduleRequest" WHERE "id" = ${initial.id} FOR UPDATE`);

      const current = await tx.rescheduleRequest.findFirst({
        where: { id: initial.id, status: "PENDING", booking: { status: "ACCEPTED", ...(isProvider ? { provider: { userId } } : { agency: { OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE", permissions: { has: "agency.bookings.assign" } } } }] } }) } },
        select: {
          id: true, proposedAvailabilityId: true, proposedStartAt: true, proposedEndAt: true,
          previousStartAt: true, previousEndAt: true,
          booking: { select: { id: true, providerId: true, agencyId: true, status: true, amountPaid: true, startAt: true, endAt: true, customer: { select: { userId: true } } } },
        },
      });
      if (!current || (!current.booking.providerId && !current.booking.agencyId)) return { ok: false as const, error: "This request or booking was updated before your decision. Refresh the inbox." };
      if (current.booking.startAt.getTime() !== current.previousStartAt.getTime() || current.booking.endAt.getTime() !== current.previousEndAt.getTime()) {
        return { ok: false as const, error: "The original booking time has changed. Refresh the inbox and contact support if needed." };
      }

      if (decision === "REJECT") {
        await tx.rescheduleRequest.update({
          where: { id: current.id },
          data: { status: "REJECTED", reviewedById: userId, reviewedAt: new Date() },
        });
        await createInAppNotification(tx, {
          userId: current.booking.customer.userId,
          type: "BOOKING_RESCHEDULED",
          title: "Reschedule request declined",
          body: "The professional could not approve the requested new time. Your original booking time remains unchanged.",
          link: `/customer/bookings/${current.booking.id}`,
        });
        await tx.auditLog.create({ data: {
          actorId: userId, action: "booking.reschedule.reject", entityType: "Booking", entityId: current.booking.id,
          metadata: { requestId: current.id, previousStartAt: current.previousStartAt.toISOString(), proposedStartAt: current.proposedStartAt.toISOString() },
        } });
        return { ok: true as const };
      }

      if (hasPositiveBookingPayment(current.booking.amountPaid.toString())) {
        return { ok: false as const, error: "A payment is recorded for this booking. Please contact support before changing this booking." };
      }
      const payment = await tx.payment.findFirst({
        where: { bookingId: current.booking.id, status: { in: [...BOOKING_PAYMENT_REVIEW_STATUSES] } },
        select: { id: true },
      });
      if (payment) return { ok: false as const, error: "A payment is in progress or recorded. Please contact support before changing this booking." };

      const oldSlot = await tx.availability.findFirst({
        where: { ...(isProvider ? { providerId: current.booking.providerId } : { agencyId: current.booking.agencyId }), startsAt: current.previousStartAt, endsAt: current.previousEndAt, status: "BOOKED" },
        select: { id: true },
      });
      const newSlot = await tx.availability.findFirst({
        where: {
          id: current.proposedAvailabilityId, ...(isProvider ? { providerId: current.booking.providerId } : { agencyId: current.booking.agencyId }),
          status: "AVAILABLE", startsAt: { equals: current.proposedStartAt, gt: new Date() },
          endsAt: current.proposedEndAt,
        },
        select: { id: true },
      });
      if (!oldSlot || !newSlot) return { ok: false as const, error: "The booking or requested time changed. Refresh the inbox and contact support if needed." };

      const conflict = await tx.booking.findFirst({
        where: {
          id: { not: current.booking.id }, ...(isProvider ? { providerId: current.booking.providerId } : { agencyId: current.booking.agencyId }),
          status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
          startAt: { lt: current.proposedEndAt }, endAt: { gt: current.proposedStartAt },
        },
        select: { id: true },
      });
      if (conflict) return { ok: false as const, error: "The proposed time is no longer free. Reject this request and ask the customer to choose another slot." };

      const now = new Date();
      await tx.availability.update({ where: { id: oldSlot.id }, data: { status: "AVAILABLE" } });
      await tx.availability.update({ where: { id: newSlot.id }, data: { status: "BOOKED" } });
      await tx.booking.update({
        where: { id: current.booking.id },
        data: {
          startAt: current.proposedStartAt,
          endAt: current.proposedEndAt,
          rescheduleCount: { increment: 1 },
          history: {
            create: {
              fromStatus: "ACCEPTED", toStatus: "ACCEPTED", actorId: userId,
              note: "Booking rescheduled after professional approval",
              metadata: {
                previousStartAt: current.previousStartAt.toISOString(),
                previousEndAt: current.previousEndAt.toISOString(),
                newStartAt: current.proposedStartAt.toISOString(),
                newEndAt: current.proposedEndAt.toISOString(),
              },
            },
          },
        },
      });
      await tx.rescheduleRequest.update({
        where: { id: current.id },
        data: { status: "APPROVED", reviewedById: userId, reviewedAt: now },
      });
      await createInAppNotification(tx, {
        userId: current.booking.customer.userId,
        type: "BOOKING_RESCHEDULED",
        title: "Your booking time was changed",
        body: "The professional approved your new event time. Your booking details now show the updated schedule.",
        link: `/customer/bookings/${current.booking.id}`,
      });
      await tx.auditLog.create({ data: {
        actorId: userId, action: "booking.reschedule.approve", entityType: "Booking", entityId: current.booking.id,
        metadata: { requestId: current.id, previousStartAt: current.previousStartAt.toISOString(), previousEndAt: current.previousEndAt.toISOString(), newStartAt: current.proposedStartAt.toISOString(), newEndAt: current.proposedEndAt.toISOString() },
      } });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] reschedule decision failed", error);
    return { ok: false, error: "We couldn't process this reschedule request. Please refresh and try again." };
  }
}
