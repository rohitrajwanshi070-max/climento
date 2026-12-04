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
    select: { id: true, reason: true, description: true, status: true, resolution: true, financialReconciledAt: true, financialReconciledById: true, financialReconciliationNote: true, createdAt: true, updatedAt: true, messages: { orderBy: { createdAt: "asc" }, take: 50, select: { id: true, body: true, evidenceNotes: true, createdAt: true, author: { select: { name: true, role: true } } } } },
  });
}

export async function getAdminDisputes() {
  const disputes = await prisma.dispute.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 100,
    select: {
      id: true, reason: true, description: true, status: true, resolution: true, financialReconciledAt: true, financialReconciledById: true, financialReconciliationNote: true, createdAt: true, updatedAt: true,
      messages: { orderBy: { createdAt: "asc" }, take: 50, select: { id: true, body: true, evidenceNotes: true, createdAt: true, author: { select: { name: true, role: true } } } },
      evidence: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, format: true, sizeBytes: true, createdAt: true, uploadedBy: { select: { name: true } } } },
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



/** Release a customer-favour dispute hold only after refund records, captured
 * payments and the booking balance reconcile exactly. This records a review;
 * payout eligibility still independently verifies full captured funds,
 * completion ledger, recipient and payout destination.
 */
export async function reconcileCustomerDisputeFinancials(adminId: string, disputeId: string, note: string): Promise<Result> {
  try {
    if (note.trim().length < 20 || note.trim().length > 2000) {
      return { ok: false, error: "Add a reconciliation note of 20–2000 characters." };
    }
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Dispute" WHERE "id" = ${disputeId} FOR UPDATE`);
      const dispute = await tx.dispute.findUnique({
        where: { id: disputeId },
        select: {
          id: true, status: true, financialReconciledAt: true,
          booking: {
            select: {
              id: true, reference: true, status: true, totalAmount: true, amountPaid: true,
              payoutItem: { select: { id: true } },
              payments: {
                where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } },
                select: { id: true, amount: true, amountRefunded: true, refunds: { select: { amount: true, status: true } } },
              },
              refunds: { where: { status: { in: ["PENDING", "PROCESSING"] } }, select: { id: true } },
            },
          },
        },
      });
      if (!dispute) return { ok: false as const, error: "Dispute not found." };
      if (dispute.status !== "RESOLVED_FOR_CUSTOMER") return { ok: false as const, error: "Only a dispute resolved in the customer's favour can enter financial reconciliation." };
      if (dispute.financialReconciledAt) return { ok: false as const, error: "This dispute has already been financially reconciled." };
      const booking = dispute.booking;
      if (booking.status !== "COMPLETED") return { ok: false as const, error: "The booking is not completed; its financial outcome requires manual review." };
      if (booking.payoutItem) return { ok: false as const, error: "A payout allocation already exists. Reconcile that payout separately; this action cannot release it." };
      if (booking.refunds.length) return { ok: false as const, error: "A refund is still pending or processing. Wait for the gateway's final result before reconciliation." };
      if (booking.payments.length === 0) return { ok: false as const, error: "No captured payment records were found." };

      let captured = 0n;
      let refunded = 0n;
      for (const payment of booking.payments) {
        const amount = parseRupees(payment.amount.toString());
        const amountRefunded = parseRupees(payment.amountRefunded.toString());
        const processedRefunds = payment.refunds.filter((refund) => refund.status === "PROCESSED")
          .reduce((sum, refund) => sum + parseRupees(refund.amount.toString()), 0n);
        const activeRefunds = payment.refunds.some((refund) => refund.status === "PENDING" || refund.status === "PROCESSING");
        if (amount <= 0n || amountRefunded < 0n || amountRefunded > amount || activeRefunds || processedRefunds !== amountRefunded) {
          return { ok: false as const, error: "Gateway refund records do not match the payment's refunded amount. Keep the payout on hold and investigate the gateway ledger." };
        }
        captured += amount;
        refunded += amountRefunded;
      }
      const netCaptured = captured - refunded;
      if (netCaptured !== parseRupees(booking.amountPaid.toString())) {
        return { ok: false as const, error: "Booking amountPaid does not match captured payments less confirmed refunds." };
      }

      await tx.dispute.update({
        where: { id: dispute.id },
        data: {
          financialReconciledAt: new Date(),
          financialReconciledById: adminId,
          financialReconciliationNote: note.trim(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "dispute.financial_reconciled",
          entityType: "Dispute",
          entityId: dispute.id,
          metadata: {
            bookingId: booking.id,
            bookingReference: booking.reference,
            capturedAmount: toDecimalString(captured),
            refundedAmount: toDecimalString(refunded),
            netCapturedAmount: toDecimalString(netCaptured),
            reconciliationNote: note.trim(),
          },
        },
      });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    console.error("[disputes] financial reconciliation failed", error);
    return { ok: false, error: "Financial reconciliation failed. The payout hold remains in place." };
  }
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


const DISPUTE_PARTICIPANT_ROLES = ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"] as const;

function disputeParticipantWhere(userId: string): Prisma.BookingWhereInput {
  return {
    OR: [
      { customer: { userId } },
      { provider: { userId } },
      { agency: { ownerId: userId } },
      { assignedMember: { userId } },
      { agency: { members: { some: { userId, status: "ACTIVE", permissions: { has: "agency.bookings.view" } } } } },
    ],
  };
}

/** Checks dispute participation on the server; a client-supplied dispute ID never grants access. */
export async function getDisputeEvidenceUploadContext(userId: string, role: string, disputeId: string) {
  if (!DISPUTE_PARTICIPANT_ROLES.includes(role as (typeof DISPUTE_PARTICIPANT_ROLES)[number])) return null;
  const dispute = await prisma.dispute.findFirst({
    where: {
      id: disputeId,
      status: { in: ACTIVE_DISPUTE_STATUSES },
      ...(role === "ADMIN" || role === "SUPER_ADMIN" ? {} : { booking: { is: disputeParticipantWhere(userId) } }),
    },
    select: { id: true },
  });
  if (!dispute) return null;
  const evidence = await prisma.disputeEvidence.findMany({ where: { disputeId: dispute.id }, select: { sizeBytes: true } });
  return { id: dispute.id, evidence };
}

export async function createDisputeEvidenceRecord(input: {
  userId: string;
  role: string;
  disputeId: string;
  storageKey: string;
  resourceType: string;
  format: string;
  mimeType: string;
  originalName: string;
  sizeBytes: number;
}): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Dispute" WHERE "id" = ${input.disputeId} FOR UPDATE`);
      const dispute = await tx.dispute.findFirst({
        where: {
          id: input.disputeId,
          status: { in: ACTIVE_DISPUTE_STATUSES },
          ...(input.role === "ADMIN" || input.role === "SUPER_ADMIN" ? {} : { booking: { is: disputeParticipantWhere(input.userId) } }),
        },
        select: { id: true, bookingId: true },
      });
      if (!dispute) return { ok: false as const, error: "Active dispute not found in your account." };
      const booking = await tx.booking.findUnique({ where: { id: dispute.bookingId }, select: { reference: true } });
      if (!booking) return { ok: false as const, error: "Booking not found." };
      const existingEvidence = await tx.disputeEvidence.findMany({ where: { disputeId: dispute.id }, select: { sizeBytes: true } });
      if (existingEvidence.length >= 10) return { ok: false as const, error: "A dispute can contain at most 10 evidence files." };
      const existingBytes = existingEvidence.reduce((total, item) => total + item.sizeBytes, 0);
      if (existingBytes + input.sizeBytes > 100 * 1024 * 1024) return { ok: false as const, error: "The combined evidence size for a dispute cannot exceed 100 MB." };
      await tx.disputeEvidence.create({
        data: {
          disputeId: dispute.id, uploadedById: input.userId, storage: "CLOUDINARY",
          storageKey: input.storageKey, resourceType: input.resourceType, format: input.format,
          mimeType: input.mimeType, originalName: input.originalName, sizeBytes: input.sizeBytes,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: input.userId, action: "dispute.evidence.upload", entityType: "Dispute", entityId: dispute.id,
          metadata: { bookingReference: booking.reference, format: input.format, sizeBytes: input.sizeBytes },
        },
      });
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[disputes] evidence record failed", error);
    return { ok: false, error: "We couldn't attach this evidence. Please try again." };
  }
}

export async function getDisputeEvidenceForDownload(userId: string, role: string, evidenceId: string) {
  const evidence = await prisma.disputeEvidence.findUnique({
    where: { id: evidenceId },
    select: { id: true, storage: true, storageKey: true, resourceType: true, format: true, disputeId: true },
  });
  if (!evidence) return null;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    const participant = await prisma.dispute.findFirst({
      where: { id: evidence.disputeId, booking: { is: disputeParticipantWhere(userId) } },
      select: { id: true },
    });
    if (!participant) return null;
  }
  return evidence;
}
