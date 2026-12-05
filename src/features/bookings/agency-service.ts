import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { depositFor, parsePercentToBps, parseRupees, splitCommission, toDecimalString } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { agencyMemberCan } from "@/lib/permissions";
import { evaluateBookingAbuse } from "@/lib/booking-abuse";
import { isBookingStartInFuture } from "@/constants/booking";
import { reserveBookingPromotion } from "./promotion";
import type { BookingRequestInput } from "./schemas";
import type { AgencyBookingDecisionInput } from "./agency-schemas";
import { releaseBookingPromotion } from "./promotion";

type Result = { ok: true } | { ok: false; error: string };

async function getAgencyAccess(userId: string, permission: "agency.bookings.view" | "agency.bookings.assign") {
  const agency = await prisma.agency.findFirst({
    where: { isActive: true, OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE" } } }] },
    select: { id: true, ownerId: true, members: { where: { userId, status: "ACTIVE" }, take: 1, select: { id: true, role: true, status: true, permissions: true } } },
  });
  if (!agency) return null;
  if (agency.ownerId === userId) return { id: agency.id, ownerId: agency.ownerId, memberId: null as string | null };
  const membership = agency.members[0];
  if (!membership || !agencyMemberCan({ agencyId: agency.id, status: membership.status, role: membership.role, permissions: membership.permissions }, agency.id, permission)) return null;
  return { id: agency.id, ownerId: agency.ownerId, memberId: membership.id };
}

export async function createAgencyBookingRequest(userId: string, input: BookingRequestInput): Promise<Result & { reference?: string }> {
  try {
    return await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({ where: { userId }, select: { id: true, user: { select: { status: true, emailVerifiedAt: true } } } });
      if (!customer || customer.user.status !== "ACTIVE" || !customer.user.emailVerifiedAt) return { ok: false as const, error: "Please verify your email and activate your customer account before booking." };
      const pkg = await tx.package.findFirst({
        where: { id: input.packageId, serviceId: input.serviceId, isActive: true, service: { status: "PUBLISHED", agency: { isActive: true, verificationStatus: "VERIFIED", owner: { status: "ACTIVE" } } } },
        select: { id: true, name: true, tier: true, price: true, currency: true, inclusions: true, service: { select: { id: true, title: true, agencyId: true, agency: { select: { id: true, ownerId: true, name: true, commissionRateOverride: true, members: { where: { userId, status: "ACTIVE" }, take: 1, select: { id: true } } } } } } },
      });
      if (!pkg?.service.agencyId || !pkg.service.agency) return { ok: false as const, error: "This agency package is no longer available. Refresh and try again." };
      const recentWindow = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recentPendingRequests = await tx.booking.count({ where: { customerId: customer.id, status: "PENDING", createdAt: { gte: recentWindow } } });
      const selfBooking = pkg.service.agency.ownerId === userId || pkg.service.agency.members.length > 0;
      const abuseDecision = evaluateBookingAbuse({ customerUserId: userId, providerUserId: pkg.service.agency.ownerId, recentPendingRequests, duplicateActiveSlot: false, isSelfBooking: selfBooking });
      if (abuseDecision.blocked) {
        await tx.auditLog.create({ data: { actorId: userId, action: "booking.abuse.blocked", entityType: "BookingRequest", metadata: { agencyId: pkg.service.agencyId, signals: abuseDecision.signals, recentPendingRequests } } });
        if (abuseDecision.signals.includes("SELF_BOOKING")) return { ok: false as const, error: "You cannot book services from an agency account you own or belong to." };
        return { ok: false as const, error: "You have too many pending booking requests. Wait for existing requests to be resolved before creating another." };
      }

      // Serialize agency calendar creation with incoming booking requests.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${pkg.service.agencyId} FOR UPDATE`);
      const initial = await tx.availability.findFirst({ where: { id: input.availabilitySlotId, agencyId: pkg.service.agencyId, status: "AVAILABLE", startsAt: { gt: new Date() } }, select: { id: true } });
      if (!initial) return { ok: false as const, error: "That time is no longer available. Refresh and choose another slot." };
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${initial.id} FOR UPDATE`);
      const slot = await tx.availability.findFirst({ where: { id: initial.id, agencyId: pkg.service.agencyId, status: "AVAILABLE" }, select: { id: true, startsAt: true, endsAt: true } });
      if (!slot || slot.startsAt <= new Date()) return { ok: false as const, error: "That time is no longer available. Refresh and choose another slot." };
      const duplicateActiveSlot = await tx.booking.findFirst({ where: { customerId: customer.id, agencyId: pkg.service.agencyId, status: { in: ["PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: slot.endsAt }, endAt: { gt: slot.startsAt } }, select: { id: true } });
      const duplicateDecision = evaluateBookingAbuse({ customerUserId: userId, providerUserId: pkg.service.agency.ownerId, recentPendingRequests, duplicateActiveSlot: Boolean(duplicateActiveSlot), isSelfBooking: false });
      if (duplicateDecision.blocked) {
        await tx.auditLog.create({ data: { actorId: userId, action: "booking.abuse.blocked", entityType: "BookingRequest", metadata: { agencyId: pkg.service.agencyId, signals: duplicateDecision.signals, recentPendingRequests } } });
        return { ok: false as const, error: "You already have an active request with this agency for this time. Open your existing booking instead." };
      }
      const conflict = await tx.booking.findFirst({ where: { agencyId: pkg.service.agencyId, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: slot.endsAt }, endAt: { gt: slot.startsAt } }, select: { id: true } });
      if (conflict) return { ok: false as const, error: "This time is already reserved by the agency. Choose another slot." };
      const settings = await tx.platformSetting.findMany({ where: { key: { in: ["commission.default_bps", "booking.default_deposit_bps"] } }, select: { key: true, value: true } });
      const map = new Map<string, Prisma.JsonValue>(settings.map((item) => [item.key, item.value] as const));
      const bps = (value: Prisma.JsonValue | undefined, fallback: number) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 10000 ? value : fallback;
      const commissionBps = pkg.service.agency.commissionRateOverride ? parsePercentToBps(pkg.service.agency.commissionRateOverride.toString()) : bps(map.get("commission.default_bps"), 1000);
      const depositBps = bps(map.get("booking.default_deposit_bps"), 3000);
      const subtotal = parseRupees(pkg.price.toString());
      const promotion = await reserveBookingPromotion(tx, input.promotionCode, subtotal);
      if (!promotion.ok) return { ok: false as const, error: promotion.error };
      const total = subtotal - promotion.discount;
      const deposit = depositFor(total, depositBps);
      const commission = splitCommission(total, commissionBps);
      const reference = `CLM-${randomBytes(5).toString("hex").toUpperCase()}`;
      await tx.booking.create({ data: {
        reference, customerId: customer.id, agencyId: pkg.service.agencyId, serviceId: pkg.service.id, packageId: pkg.id, promotionId: promotion.promotionId, status: "PENDING",
        eventName: input.eventName, eventNotes: input.eventNotes ?? null, guestCount: input.guestCount ?? null,
        startAt: slot.startsAt, endAt: slot.endsAt, venueName: input.venueName ?? null, venueAddress: input.venueAddress ?? null,
        currency: pkg.currency, subtotal: toDecimalString(subtotal), discountTotal: toDecimalString(promotion.discount), totalAmount: toDecimalString(total), depositAmount: toDecimalString(deposit),
        amountPaid: "0.00", commissionRate: (commissionBps / 100).toFixed(2), commissionAmount: toDecimalString(commission.commission),
        packageSnapshot: { serviceTitle: pkg.service.title, professionalName: pkg.service.agency.name, packageName: pkg.name, tier: pkg.tier, price: toDecimalString(subtotal), discount: toDecimalString(promotion.discount), promotionCode: input.promotionCode ?? null, currency: pkg.currency, depositPercent: (depositBps / 100).toFixed(2), inclusions: pkg.inclusions },
        history: { create: { fromStatus: null, toStatus: "PENDING", actorId: userId, note: "Agency booking request submitted by customer" } },
      } });
      await createInAppNotification(tx, { userId: pkg.service.agency.ownerId, type: "BOOKING_REQUESTED", title: "New agency booking request", body: `A customer requested ${pkg.service.title} for ${input.eventName}.`, link: "/agency/bookings" });
      return { ok: true as const, reference };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[agency-booking] request failed", error);
    return { ok: false, error: "We couldn't submit your agency booking request. Please try again." };
  }
}

export async function decideAgencyBooking(userId: string, input: AgencyBookingDecisionInput): Promise<Result> {
  const access = await getAgencyAccess(userId, "agency.bookings.assign");
  if (!access) return { ok: false, error: "You do not have permission to manage this agency's bookings." };
  try {
    return await prisma.$transaction(async (tx) => {
      // Revalidate the actor after taking the tenant lock. Permission changes
      // use the same Agency -> AgencyMember order, so a revoked member cannot
      // decide a booking using an earlier access snapshot.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${access.id} AND "isActive" = TRUE FOR UPDATE`);
      const activeAgency = await tx.agency.findFirst({ where: { id: access.id, isActive: true }, select: { id: true, ownerId: true } });
      if (!activeAgency) return { ok: false as const, error: "This agency is no longer active." };
      if (activeAgency.ownerId !== userId) {
        if (!access.memberId) return { ok: false as const, error: "Your agency booking permission has changed. Refresh and try again." };
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "AgencyMember" WHERE "id" = ${access.memberId} FOR UPDATE`);
        const actor = await tx.agencyMember.findFirst({
          where: { id: access.memberId, agencyId: access.id, userId, status: "ACTIVE" },
          select: { id: true, agencyId: true, role: true, status: true, permissions: true },
        });
        if (!actor || !agencyMemberCan(actor, access.id, "agency.bookings.assign")) {
          return { ok: false as const, error: "Your agency booking permission has changed. Refresh and try again." };
        }
      }
      const initial = await tx.booking.findFirst({ where: { id: input.bookingId, agencyId: access.id }, select: { id: true, status: true, startAt: true, endAt: true, customer: { select: { userId: true } } } });
      if (!initial || initial.status !== "PENDING") return { ok: false as const, error: "This booking is not awaiting an agency decision." };
      if (input.decision === "ACCEPT" && !isBookingStartInFuture(initial.startAt)) return { ok: false as const, error: "This event time has already started. The request can no longer be accepted online." };
      const slot = await tx.availability.findFirst({ where: { agencyId: access.id, startsAt: initial.startAt, endsAt: initial.endAt, status: "AVAILABLE" }, select: { id: true } });
      if (input.decision === "ACCEPT" && !slot) return { ok: false as const, error: "The matching agency availability slot is no longer open." };
      if (slot) await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${slot.id} FOR UPDATE`);
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initial.id} FOR UPDATE`);
      const current = await tx.booking.findFirst({ where: { id: initial.id, agencyId: access.id, status: "PENDING" }, select: { id: true, startAt: true, endAt: true } });
      if (!current) return { ok: false as const, error: "This booking was already processed." };
      if (input.decision === "ACCEPT") {
        if (!isBookingStartInFuture(current.startAt) || current.startAt.getTime() !== initial.startAt.getTime() || current.endAt.getTime() !== initial.endAt.getTime()) return { ok: false as const, error: "This event time has changed or already started. Refresh the booking inbox." };
        const lockedSlot = await tx.availability.findFirst({ where: { id: slot!.id, agencyId: access.id, status: "AVAILABLE" }, select: { id: true } });
        if (!lockedSlot) return { ok: false as const, error: "The slot has just been taken. Refresh the booking inbox." };
        const conflict = await tx.booking.findFirst({ where: { id: { not: initial.id }, agencyId: access.id, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: initial.endAt }, endAt: { gt: initial.startAt } }, select: { id: true } });
        if (conflict) return { ok: false as const, error: "Another accepted agency booking overlaps this time. Please review the calendar." };
        const competing = await tx.booking.findMany({ where: { id: { not: initial.id }, agencyId: access.id, status: "PENDING", startAt: { lt: initial.endAt }, endAt: { gt: initial.startAt } }, select: { id: true, customer: { select: { userId: true } } } });
        if (competing.length) {
          const ids = competing.map((item) => item.id);
          const rejectedAt = new Date();
          // Use the rows actually changed by PostgreSQL, not the earlier
          // candidate list, for history and notifications.
          const rejectedRows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
            UPDATE "Booking"
            SET "status" = 'REJECTED', "rejectedAt" = ${rejectedAt}, "updatedAt" = ${rejectedAt}
            WHERE "id" IN (${Prisma.join(ids)}) AND "status" = 'PENDING'
            RETURNING "id"
          `);
          const rejectedIds = rejectedRows.map((row) => row.id);
          if (rejectedIds.length) {
            for (const rejectedId of rejectedIds) await releaseBookingPromotion(tx, rejectedId);
            await tx.bookingHistory.createMany({ data: rejectedIds.map((bookingId) => ({ bookingId, fromStatus: "PENDING" as const, toStatus: "REJECTED" as const, actorId: userId, note: "Another agency booking request for this time was accepted" })) });
            const rejectedBookings = await tx.booking.findMany({
              where: { id: { in: rejectedIds } },
              select: { id: true, customer: { select: { userId: true } } },
            });
            for (const item of rejectedBookings) await createInAppNotification(tx, { userId: item.customer.userId, type: "BOOKING_REJECTED", title: "Agency time slot no longer available", body: "The agency accepted another request for this time. Please choose a different available slot.", link: `/customer/bookings/${item.id}` });
          }
        }
        await tx.availability.update({ where: { id: lockedSlot.id }, data: { status: "BOOKED" } });
      }
      await tx.booking.update({ where: { id: current.id }, data: { status: input.decision === "ACCEPT" ? "ACCEPTED" : "REJECTED", ...(input.decision === "ACCEPT" ? { acceptedAt: new Date() } : { rejectedAt: new Date() }), history: { create: { fromStatus: "PENDING", toStatus: input.decision === "ACCEPT" ? "ACCEPTED" : "REJECTED", actorId: userId, note: input.decision === "ACCEPT" ? "Agency accepted booking request" : "Agency rejected booking request" } } } });
      if (input.decision === "REJECT") await releaseBookingPromotion(tx, current.id);
      await createInAppNotification(tx, { userId: initial.customer.userId, type: input.decision === "ACCEPT" ? "BOOKING_ACCEPTED" : "BOOKING_REJECTED", title: input.decision === "ACCEPT" ? "Agency accepted your booking" : "Agency declined your booking", body: input.decision === "ACCEPT" ? "The agency accepted your request. The team will coordinate the assigned professional." : "The agency could not accept this request. You can explore other services.", link: `/customer/bookings/${initial.id}` });
      await tx.auditLog.create({ data: {
        actorId: userId, action: input.decision === "ACCEPT" ? "booking.agency.accept" : "booking.agency.reject",
        entityType: "Booking", entityId: initial.id,
        metadata: { fromStatus: "PENDING", toStatus: input.decision === "ACCEPT" ? "ACCEPTED" : "REJECTED", agencyId: access.id, agencyMemberId: access.memberId },
      } });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[agency-booking] decision failed", error);
    return { ok: false, error: "We couldn't process this booking. Refresh and try again." };
  }
}

export async function assignAgencyBooking(userId: string, bookingId: string, memberId: string): Promise<Result> {
  const access = await getAgencyAccess(userId, "agency.bookings.assign");
  if (!access) return { ok: false, error: "You do not have permission to assign agency bookings." };

  try {
    return await prisma.$transaction(async (tx) => {
      // Lock the tenant first, then all involved memberships in a stable order.
      // This makes agency deactivation, permission revocation and member removal
      // serialize with an assignment instead of relying on stale pre-transaction reads.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${access.id} FOR UPDATE`);
      const agency = await tx.agency.findFirst({
        where: { id: access.id, isActive: true },
        select: { id: true, ownerId: true },
      });
      if (!agency) return { ok: false as const, error: "This agency is no longer active." };

      const membershipIds = [access.memberId, memberId].filter((id): id is string => Boolean(id));
      for (const id of [...new Set(membershipIds)].sort()) {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "AgencyMember" WHERE "id" = ${id} FOR UPDATE`);
      }

      if (agency.ownerId !== userId) {
        const actorMembership = access.memberId
          ? await tx.agencyMember.findFirst({
              where: { id: access.memberId, agencyId: access.id, userId, status: "ACTIVE" },
              select: { id: true, agencyId: true, role: true, status: true, permissions: true },
            })
          : null;
        if (!actorMembership || !agencyMemberCan(actorMembership, access.id, "agency.bookings.assign")) {
          return { ok: false as const, error: "Your agency booking assignment permission has changed. Refresh and try again." };
        }
      }

      const member = await tx.agencyMember.findFirst({
        where: { id: memberId, agencyId: access.id, status: "ACTIVE", role: { not: "OWNER" } },
        select: { id: true, userId: true },
      });
      if (!member) return { ok: false as const, error: "Choose an active team member from this agency." };

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${bookingId} FOR UPDATE`);
      const booking = await tx.booking.findFirst({
        where: { id: bookingId, agencyId: access.id, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] } },
        select: {
          id: true,
          status: true,
          assignedMemberId: true,
          startAt: true,
          endAt: true,
          customer: { select: { userId: true } },
          service: { select: { title: true } },
        },
      });
      if (!booking) return { ok: false as const, error: "Only accepted agency bookings can be assigned." };

      // A repeated submit for the same assignee is an idempotent no-op.
      if (booking.assignedMemberId === member.id) return { ok: true as const };

      // Respect a team member's explicitly blocked personal calendar before
      // assigning or reassigning a live project. Agency-wide availability is
      // separate: this check prevents a coordinator from double-booking a person.
      const memberBlock = await tx.availability.findFirst({
        where: {
          memberId: member.id,
          status: "BLOCKED",
          startsAt: { lt: booking.endAt },
          endsAt: { gt: booking.startAt },
        },
        select: { id: true },
      });
      if (memberBlock) {
        return { ok: false as const, error: "This team member is marked unavailable during the booking time. Choose another member or update their personal calendar." };
      }
      const otherAssignment = await tx.booking.findFirst({
        where: {
          id: { not: booking.id },
          assignedMemberId: member.id,
          status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
          startAt: { lt: booking.endAt },
          endAt: { gt: booking.startAt },
        },
        select: { id: true },
      });
      if (otherAssignment) {
        return { ok: false as const, error: "This team member already has an overlapping active project. Choose another member." };
      }

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          assignedMemberId: member.id,
          history: {
            create: {
              fromStatus: booking.status,
              toStatus: booking.status,
              actorId: userId,
              note: "Agency assigned booking to a team member",
              metadata: { assignedMemberId: member.id },
            },
          },
        },
      });
      await createInAppNotification(tx, {
        userId: member.userId,
        type: "SYSTEM",
        title: "A project has been assigned to you",
        body: `You have been assigned to ${booking.service.title}.`,
        link: "/agency/bookings",
      });
      await createInAppNotification(tx, {
        userId: booking.customer.userId,
        type: "SYSTEM",
        title: "Your agency team is assigned",
        body: "The agency has assigned a team member to coordinate your project.",
        link: `/customer/bookings/${booking.id}`,
      });
      await tx.auditLog.create({ data: {
        actorId: userId, action: "booking.agency.assign_member", entityType: "Booking", entityId: booking.id,
        metadata: { agencyId: access.id, assignedMemberId: member.id, previousAssignedMemberId: booking.assignedMemberId },
      } });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[agency-booking] assignment failed", error);
    return { ok: false, error: "We couldn't assign this booking right now. Refresh and try again." };
  }
}
