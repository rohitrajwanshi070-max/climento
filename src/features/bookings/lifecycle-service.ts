import "server-only";

import { Prisma } from "@prisma/client";
import { createInAppNotification } from "@/features/notifications/service";
import { canCompleteBooking } from "@/lib/booking-completion";
import { agencyMemberCan } from "@/lib/permissions";
import { parseRupees, toDecimalString } from "@/lib/money";
import { assertLedgerBalanced, type BalancedLedgerLine } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";

type Result = { ok: true; status: "IN_PROGRESS" | "COMPLETED" } | { ok: false; error: string };
type Actor = { kind: "PROVIDER"; userId: string } | { kind: "AGENCY"; userId: string };

async function transitionBooking(actor: Actor, bookingId: string, action: "START" | "COMPLETE"): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Discover the tenant without taking a row lock, then use the shared
      // Agency -> AgencyMember -> Booking order used by team permission updates
      // and booking assignment. This prevents a revoked member from completing
      // work with a stale permission snapshot.
      const initial = await tx.booking.findUnique({
        where: { id: bookingId },
        select: { id: true, agencyId: true },
      });
      if (!initial) return { ok: false as const, error: "Booking not found." };

      if (actor.kind === "AGENCY") {
        if (!initial.agencyId) return { ok: false as const, error: "This is not an agency booking." };
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${initial.agencyId} AND "isActive" = TRUE FOR UPDATE`);
        const agencyAccess = await tx.agency.findFirst({
          where: { id: initial.agencyId, isActive: true },
          select: { id: true, ownerId: true },
        });
        if (!agencyAccess) return { ok: false as const, error: "This agency is no longer active." };
        if (agencyAccess.ownerId !== actor.userId) {
          const membership = await tx.agencyMember.findFirst({
            where: { agencyId: initial.agencyId, userId: actor.userId, status: "ACTIVE" },
            select: { id: true },
          });
          if (!membership) return { ok: false as const, error: "You do not have permission to manage this agency booking." };
          await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "AgencyMember" WHERE "id" = ${membership.id} FOR UPDATE`);
          const currentMembership = await tx.agencyMember.findFirst({
            where: { id: membership.id, agencyId: initial.agencyId, userId: actor.userId, status: "ACTIVE" },
            select: { id: true, agencyId: true, role: true, status: true, permissions: true },
          });
          if (!currentMembership || !agencyMemberCan(currentMembership, initial.agencyId, "agency.bookings.assign")) {
            return { ok: false as const, error: "Your agency booking permission has changed. Refresh and try again." };
          }
        }
      }

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${bookingId} FOR UPDATE`);

      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        select: {
          id: true, reference: true, status: true, providerId: true, agencyId: true,
          totalAmount: true, amountPaid: true, commissionRate: true, commissionAmount: true,
          customer: { select: { userId: true } },
          provider: { select: { userId: true, isActive: true } },
          agency: {
            select: {
              id: true, ownerId: true, isActive: true,
              members: { where: { userId: actor.userId, status: "ACTIVE" }, take: 1, select: { role: true, status: true, permissions: true } },
            },
          },
        },
      });
      if (!booking) return { ok: false as const, error: "Booking not found." };

      if (actor.kind === "PROVIDER") {
        if (!booking.providerId || booking.provider?.userId !== actor.userId || !booking.provider.isActive) {
          return { ok: false as const, error: "This booking does not belong to your active professional account." };
        }
      } else {
        const agency = booking.agency;
        const membership = agency?.members[0];
        const allowed = !!agency?.isActive && (
          agency.ownerId === actor.userId
          || (!!membership && agencyMemberCan({
            agencyId: agency.id,
            status: membership.status,
            role: membership.role,
            permissions: membership.permissions,
          }, agency.id, "agency.bookings.assign"))
        );
        if (!booking.agencyId || !allowed) {
          return { ok: false as const, error: "You do not have permission to manage this agency booking." };
        }
      }

      if (action === "START") {
        if (booking.status !== "CONFIRMED") {
          return { ok: false as const, error: "Only a confirmed booking can be marked as work in progress." };
        }
        const now = new Date();
        await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "IN_PROGRESS",
            startedAt: now,
            history: { create: { fromStatus: "CONFIRMED", toStatus: "IN_PROGRESS", actorId: actor.userId, note: "Professional marked the booking work as started." } },
          },
        });
        await createInAppNotification(tx, {
          userId: booking.customer.userId,
          type: "SYSTEM",
          title: "Your project is now in progress",
          body: "The professional has started working on your booking.",
          link: `/customer/bookings/${booking.id}`,
        });
        await tx.auditLog.create({ data: {
          actorId: actor.userId, action: "booking.start", entityType: "Booking", entityId: booking.id,
          metadata: { fromStatus: "CONFIRMED", toStatus: "IN_PROGRESS", actorKind: actor.kind },
        } });
        return { ok: true as const, status: "IN_PROGRESS" as const };
      }

      if (booking.status === "COMPLETED" && await tx.commission.findUnique({ where: { bookingId: booking.id }, select: { id: true } })) {
        return { ok: true as const, status: "COMPLETED" as const };
      }
      if (booking.status !== "IN_PROGRESS") {
        return { ok: false as const, error: "Only work in progress can be marked completed." };
      }

      const [payments, activeDisputes, pendingRefunds, existingCommission] = await Promise.all([
        tx.payment.findMany({
          where: { bookingId: booking.id, status: { in: ["CAPTURED", "PARTIALLY_REFUNDED"] } },
          select: { amount: true, amountRefunded: true },
        }),
        tx.dispute.count({ where: { bookingId: booking.id, status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
        tx.refund.count({ where: { bookingId: booking.id, status: { in: ["PENDING", "PROCESSING"] } } }),
        tx.commission.findUnique({ where: { bookingId: booking.id }, select: { id: true } }),
      ]);
      const netPaid = payments.reduce(
        (total, payment) => total + parseRupees(payment.amount.toString()) - parseRupees(payment.amountRefunded.toString()),
        0n,
      );
      const totalAmount = parseRupees(booking.totalAmount.toString());
      const recordedPaid = parseRupees(booking.amountPaid.toString());
      // The booking aggregate and the independently reconciled gateway
      // payment/refund records must agree before funds are allocated to the
      // platform and service partner. A mismatch is a financial hold, not a
      // condition that should be silently settled during completion.
      if (netPaid < 0n || recordedPaid !== netPaid) {
        await tx.auditLog.create({
          data: {
            actorId: actor.userId,
            action: "booking.completion_financial_mismatch",
            entityType: "Booking",
            entityId: booking.id,
            metadata: {
              bookingReference: booking.reference,
              bookingAmountPaid: toDecimalString(recordedPaid),
              reconciledNetPayments: toDecimalString(netPaid),
              paymentRecordCount: payments.length,
            },
          },
        });
        return { ok: false as const, error: "The booking payment records need a finance review before completion. Climento support has been notified." };
      }
      const allowed = canCompleteBooking({
        status: booking.status,
        totalAmount,
        netPaid,
        hasActiveDispute: activeDisputes > 0,
        hasPendingRefund: pendingRefunds > 0,
        commissionExists: !!existingCommission,
      });
      if (!allowed) {
        if (activeDisputes) return { ok: false as const, error: "This booking has an active dispute. Climento must resolve it before completion." };
        if (pendingRefunds) return { ok: false as const, error: "A refund is still being processed. Completion is temporarily blocked." };
        if (netPaid !== totalAmount) return { ok: false as const, error: "The full booking amount must be captured before you can complete this booking." };
        return { ok: false as const, error: "This booking has already been financially settled or cannot be completed." };
      }

      const commissionAmount = parseRupees(booking.commissionAmount.toString());
      if (commissionAmount > totalAmount) return { ok: false as const, error: "The saved commission exceeds the booking total. Please contact Climento support." };
      const providerNet = totalAmount - commissionAmount;
      const lines: BalancedLedgerLine[] = [
        { accountCode: "BOOKING_FUNDS_PAYABLE", direction: "DEBIT", amount: totalAmount },
      ];
      if (commissionAmount > 0n) lines.push({ accountCode: "PLATFORM_COMMISSION_REVENUE", direction: "CREDIT", amount: commissionAmount });
      if (providerNet > 0n) lines.push({ accountCode: "SERVICE_PARTNER_PAYABLE", direction: "CREDIT", amount: providerNet });
      assertLedgerBalanced(lines);

      const now = new Date();
      await tx.commission.create({
        data: {
          bookingId: booking.id,
          providerId: booking.providerId,
          agencyId: booking.agencyId,
          rate: booking.commissionRate,
          baseAmount: booking.totalAmount,
          amount: booking.commissionAmount,
          status: "ACCRUED",
        },
      });
      await tx.ledgerTransaction.create({
        data: {
          sourceType: "BOOKING_COMPLETION",
          sourceId: booking.id,
          description: "Booking completion allocation for " + booking.reference,
          currency: "INR",
          entries: {
            create: lines.map((line) => ({
              accountCode: line.accountCode,
              direction: line.direction,
              amount: toDecimalString(line.amount),
              currency: "INR",
            })),
          },
        },
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "COMPLETED",
          completedAt: now,
          history: { create: { fromStatus: "IN_PROGRESS", toStatus: "COMPLETED", actorId: actor.userId, note: "Professional marked the work as completed. Commission and provider payable were recorded in the ledger." } },
        },
      });
      await createInAppNotification(tx, {
        userId: booking.customer.userId,
        type: "BOOKING_ACCEPTED",
        title: "Your booking is marked completed",
        body: "The professional has marked your project as completed. You can review the delivery or contact Climento support if something is wrong.",
        link: `/customer/bookings/${booking.id}`,
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          action: "booking.complete",
          entityType: "Booking",
          entityId: booking.id,
          metadata: {
            reference: booking.reference,
            grossAmount: toDecimalString(totalAmount),
            commissionAmount: toDecimalString(commissionAmount),
            providerPayable: toDecimalString(providerNet),
          },
        },
      });
      return { ok: true as const, status: "COMPLETED" as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking-lifecycle] transition failed", error);
    return { ok: false, error: "We couldn't update this booking. Refresh the page and try again." };
  }
}

export function updateProviderBookingProgress(userId: string, bookingId: string, action: "START" | "COMPLETE") {
  return transitionBooking({ kind: "PROVIDER", userId }, bookingId, action);
}

export function updateAgencyBookingProgress(userId: string, bookingId: string, action: "START" | "COMPLETE") {
  return transitionBooking({ kind: "AGENCY", userId }, bookingId, action);
}
