import "server-only";

import { getDisputeAttention } from "@/lib/dispute-attention";
import { sortDisputesForAdmin } from "@/lib/dispute-queue";

import { Prisma, type DisputeStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { detectOffPlatformContact } from "@/lib/off-platform-contact";
import { parseRupees, toDecimalString } from "@/lib/money";
import type { DisputeMessageInput, OpenDisputeInput, UpdateDisputeInput } from "./schemas";

type Result = { ok: true } | { ok: false; error: string };
const ACTIVE_DISPUTE_STATUSES: DisputeStatus[] = ["OPEN", "UNDER_REVIEW"];

export async function openBookingDispute(userId: string, input: OpenDisputeInput): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${input.bookingId} FOR UPDATE`);
      const booking = await tx.booking.findFirst({
        where: { id: input.bookingId, customer: { userId } },
        select: {
          id: true, reference: true, status: true, provider: { select: { userId: true } },
          agency: { select: { ownerId: true } },
          assignedMember: { select: { userId: true } },
        },
      });
      if (!booking) return { ok: false as const, error: "Booking not found in your account." };
      if (!["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "REFUNDED", "REFUND_PENDING"].includes(booking.status)) {
        return { ok: false as const, error: "A dispute can be opened after the professional accepts the booking." };
      }
      const openingSignals = detectOffPlatformContact(input.description);
      if (openingSignals.length > 0) {
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: "dispute.off_platform_contact_blocked",
            entityType: "Booking",
            entityId: booking.id,
            metadata: { bookingReference: booking.reference, signals: openingSignals, stage: "OPEN_DISPUTE" },
          },
        });
        return { ok: false as const, error: "Please remove phone numbers, email addresses, UPI IDs or direct-payment requests. Keep dispute communication and payments on Climento." };
      }
      const existing = await tx.dispute.findFirst({
        where: { bookingId: booking.id, status: { in: ACTIVE_DISPUTE_STATUSES } },
        select: { id: true },
      });
      if (existing) return { ok: false as const, error: "There is already an active dispute for this booking." };

      const dispute = await tx.dispute.create({
        data: { bookingId: booking.id, openedById: userId, reason: input.reason, description: input.description },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: "dispute.open",
          entityType: "Dispute",
          entityId: dispute.id,
          metadata: { bookingId: booking.id, bookingReference: booking.reference, reason: input.reason },
        },
      });
      const recipients = new Map<string, string>();
      if (booking.provider?.userId) recipients.set(booking.provider.userId, "/provider/bookings");
      if (booking.agency?.ownerId) recipients.set(booking.agency.ownerId, "/agency/bookings");
      if (booking.assignedMember?.userId) recipients.set(booking.assignedMember.userId, "/agency/bookings");
      for (const [recipientId, link] of recipients) {
        if (recipientId === userId) continue;
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "DISPUTE_UPDATE",
          title: "A booking dispute was opened",
          body: `A customer raised a dispute for booking ${booking.reference}.`,
          link,
        });
      }
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[disputes] opening dispute failed", error);
    return { ok: false, error: "We couldn't open the dispute. Please try again." };
  }
}

export async function getBookingDisputesForCustomer(userId: string, bookingId: string) {
  return prisma.dispute.findMany({
    where: { bookingId, booking: { customer: { userId } } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { id: true, reason: true, description: true, status: true, resolution: true, createdAt: true, updatedAt: true, messages: { orderBy: { createdAt: "asc" }, take: 50, select: { id: true, body: true, evidenceNotes: true, createdAt: true, author: { select: { name: true, role: true } } } } },
  });
}

export async function getAdminDisputes() {
  const disputes = await prisma.dispute.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 100,
    select: {
      id: true, reason: true, description: true, status: true, resolution: true, createdAt: true, updatedAt: true,
      messages: { orderBy: { createdAt: "asc" }, take: 50, select: { id: true, body: true, evidenceNotes: true, createdAt: true, author: { select: { name: true, role: true } } } },
      openedBy: { select: { name: true, email: true } },
      booking: {
        select: {
          id: true, reference: true, status: true, totalAmount: true, amountPaid: true,
          payments: { where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } }, select: { amount: true, amountRefunded: true, status: true } },
          refunds: { orderBy: { createdAt: "desc" }, select: { amount: true, status: true, gatewayRefundId: true, processedAt: true, createdAt: true } },
          service: { select: { title: true } },
          provider: { select: { displayName: true } },
          agency: { select: { name: true } },
          customer: { select: { user: { select: { name: true, email: true } } } },
        },
      },
    },
  });
  return sortDisputesForAdmin(disputes.map((dispute) => ({
    ...dispute,
    ...getDisputeAttention({ status: dispute.status, createdAt: dispute.createdAt }),
    booking: {
      ...dispute.booking,
      totalAmount: dispute.booking.totalAmount.toString(),
      amountPaid: dispute.booking.amountPaid.toString(),
      capturedAmount: toDecimalString(dispute.booking.payments.reduce((sum, payment) => sum + parseRupees(payment.amount.toString()), 0n)),
      refundedAmount: toDecimalString(dispute.booking.payments.reduce((sum, payment) => sum + parseRupees(payment.amountRefunded.toString()), 0n)),
      payments: dispute.booking.payments.map((payment) => ({ amount: payment.amount.toString(), amountRefunded: payment.amountRefunded.toString(), status: payment.status })),
      refunds: dispute.booking.refunds.map((refund) => ({ amount: refund.amount.toString(), status: refund.status, hasGatewayReference: Boolean(refund.gatewayRefundId), processedAt: refund.processedAt, createdAt: refund.createdAt })),
    },
  })));
}


export async function addDisputeMessage(userId: string, role: string, input: DisputeMessageInput): Promise<Result> {
  try {
    if (!["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"].includes(role)) {
      return { ok: false, error: "Your account cannot reply to this dispute." };
    }
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Dispute" WHERE "id" = ${input.disputeId} FOR UPDATE`);
      const dispute = await tx.dispute.findFirst({
        where: {
          id: input.disputeId,
          status: { in: ACTIVE_DISPUTE_STATUSES },
          ...(role === "ADMIN" || role === "SUPER_ADMIN" ? {} : {
            booking: {
              OR: [
                { customer: { userId } },
                { provider: { userId } },
                { agency: { ownerId: userId } },
                { agency: { members: { some: { userId, status: "ACTIVE", permissions: { has: "agency.bookings.view" } } } } },
              ],
            },
          }),
        },
        select: { id: true, booking: { select: { reference: true, customer: { select: { userId: true } }, provider: { select: { userId: true } }, agency: { select: { ownerId: true } }, assignedMember: { select: { userId: true } } } } },
      });
      if (!dispute) return { ok: false as const, error: "Active dispute not found in your account." };
      const offPlatformSignals = detectOffPlatformContact(`${input.body} ${input.evidenceNotes || ""}`);
      if (offPlatformSignals.length > 0) {
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: "dispute.off_platform_contact_blocked",
            entityType: "Dispute",
            entityId: dispute.id,
            metadata: { bookingReference: dispute.booking.reference, signals: offPlatformSignals },
          },
        });
        return { ok: false as const, error: "For payment safety, don't share phone numbers, email addresses, UPI IDs or request direct payments in dispute messages. Keep communication and payments on Climento." };
      }
      const message = await tx.disputeMessage.create({
        data: { disputeId: dispute.id, authorId: userId, body: input.body, evidenceNotes: input.evidenceNotes || null },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: "dispute.message.add",
          entityType: "DisputeMessage",
          entityId: message.id,
          metadata: { disputeId: dispute.id, bookingReference: dispute.booking.reference, hasEvidenceNotes: Boolean(input.evidenceNotes) },
        },
      });
      const recipients = new Set([
        dispute.booking.customer.userId,
        dispute.booking.provider?.userId,
        dispute.booking.agency?.ownerId,
        dispute.booking.assignedMember?.userId,
      ].filter((id): id is string => Boolean(id) && id !== userId));
      for (const recipientId of recipients) {
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "DISPUTE_UPDATE",
          title: "New response on a booking dispute",
          body: `A participant added information to dispute for booking ${dispute.booking.reference}.`,
          link: recipientId === dispute.booking.customer.userId ? "/customer" : (dispute.booking.agency?.ownerId === recipientId || dispute.booking.assignedMember?.userId === recipientId) ? "/agency/bookings" : "/provider/bookings",
        });
      }
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[disputes] adding response failed", error);
    return { ok: false, error: "We couldn't add your response. Please try again." };
  }
}

export async function updateDisputeByAdmin(adminId: string, input: UpdateDisputeInput): Promise<Result> {
  try {
    if (input.status !== "UNDER_REVIEW" && input.resolution.trim().length < 10) {
      return { ok: false, error: "Add a decision or closure note of at least 10 characters before closing this dispute." };
    }
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Dispute" WHERE "id" = ${input.disputeId} FOR UPDATE`);
      const dispute = await tx.dispute.findUnique({
        where: { id: input.disputeId },
        select: {
          id: true,
          status: true,
          openedById: true,
          booking: {
            select: {
              reference: true,
              provider: { select: { userId: true } },
              agency: { select: { ownerId: true } },
              assignedMember: { select: { userId: true } },
            },
          },
        },
      });
      if (!dispute) return { ok: false as const, error: "Dispute not found." };
      if (!ACTIVE_DISPUTE_STATUSES.includes(dispute.status)) {
        return { ok: false as const, error: "This dispute has already been resolved." };
      }
      await tx.dispute.update({
        where: { id: dispute.id },
        data: {
          status: input.status,
          resolution: input.resolution.trim() || null,
          resolvedById: input.status === "UNDER_REVIEW" ? null : adminId,
          resolvedAt: input.status === "UNDER_REVIEW" ? null : new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "dispute.update",
          entityType: "Dispute",
          entityId: dispute.id,
          metadata: {
            bookingReference: dispute.booking.reference,
            previousStatus: dispute.status,
            newStatus: input.status,
          },
        },
      });
      const recipients = new Map<string, string>([
        [dispute.openedById, "/customer"],
        ...(dispute.booking.provider?.userId ? [[dispute.booking.provider.userId, "/provider/bookings"] as [string, string]] : []),
        ...(dispute.booking.agency?.ownerId ? [[dispute.booking.agency.ownerId, "/agency/bookings"] as [string, string]] : []),
        ...(dispute.booking.assignedMember?.userId ? [[dispute.booking.assignedMember.userId, "/agency/bookings"] as [string, string]] : []),
      ]);
      for (const [recipientId, link] of recipients) {
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "DISPUTE_UPDATE",
          title: "A booking dispute was updated",
          body: `Dispute for booking ${dispute.booking.reference} is now ${input.status.replaceAll("_", " ").toLowerCase()}.`,
          link,
        });
      }
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[disputes] admin update failed", error);
    return { ok: false, error: "We couldn't update this dispute. Please try again." };
  }
}
