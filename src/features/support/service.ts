import "server-only";

import { randomBytes } from "node:crypto";
import { Prisma, type Role, type TicketPriority, type TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { detectOffPlatformContact } from "@/lib/off-platform-contact";
import type { CreateSupportTicketInput, SupportMessageInput } from "./schemas";

const STAFF_ROLES: Role[] = ["ADMIN", "SUPER_ADMIN"];
const isStaff = (role: Role) => STAFF_ROLES.includes(role);
type Result = { ok: true; reference?: string } | { ok: false; error: string };

export async function getSupportTickets(userId: string, role: Role) {
  return prisma.supportTicket.findMany({
    where: isStaff(role) ? {} : { requesterId: userId },
    orderBy: [{ priority: "desc" }, { updatedAt: "desc" }],
    take: 100,
    select: {
      id: true, reference: true, subject: true, status: true, priority: true, createdAt: true, updatedAt: true,
      requester: { select: { name: true, email: true } },
      booking: { select: { reference: true } },
      _count: { select: { messages: isStaff(role) ? true : { where: { isInternal: false } } } },
    },
  });
}

export async function getSupportTicketDetails(userId: string, role: Role, ticketId: string) {
  const ticket = await prisma.supportTicket.findFirst({
    where: { id: ticketId, ...(isStaff(role) ? {} : { requesterId: userId }) },
    select: {
      id: true, reference: true, subject: true, status: true, priority: true, createdAt: true, updatedAt: true, closedAt: true,
      requesterId: true,
      requester: { select: { id: true, name: true, email: true } },
      booking: { select: { id: true, reference: true, status: true } },
      messages: {
        where: isStaff(role) ? {} : { isInternal: false },
        orderBy: { createdAt: "asc" },
        select: { id: true, body: true, isInternal: true, createdAt: true, author: { select: { id: true, name: true, role: true } } },
      },
    },
  });
  if (!ticket) return null;
  return { ...ticket, isStaff: isStaff(role), isRequester: ticket.requesterId === userId };
}

async function userCanAccessBooking(userId: string, role: Role, bookingId: string) {
  if (role === "ADMIN" || role === "SUPER_ADMIN") return true;
  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      OR: [
        { customer: { userId } },
        { provider: { userId } },
        { agency: { ownerId: userId } },
        { agency: { members: { some: { userId, status: "ACTIVE" } } } },
      ],
    },
    select: { id: true },
  });
  return Boolean(booking);
}

export async function createSupportTicket(userId: string, role: Role, input: CreateSupportTicketInput): Promise<Result & { ticketId?: string }> {
  try {
    const contactSignals = detectOffPlatformContact(`${input.subject} ${input.message}`);
    if (contactSignals.length) {
      await prisma.auditLog.create({
        data: { actorId: userId, action: "support.off_platform_contact_blocked", entityType: "User", entityId: userId, metadata: { signals: contactSignals, stage: "OPEN_TICKET" } },
      }).catch((error) => console.error("[support] blocked-contact audit failed", error));
      return { ok: false, error: "Please don't include phone numbers, email addresses, UPI IDs or direct-payment requests. Climento support will contact you through your account." };
    }
    if (input.bookingId && !(await userCanAccessBooking(userId, role, input.bookingId))) {
      return { ok: false, error: "That booking could not be found in your account." };
    }
    if (input.requestType === "PAID_CANCELLATION" && (!input.bookingId || role !== "CUSTOMER")) {
      return { ok: false, error: "Paid booking cancellation reviews can only be requested by the customer who made the booking." };
    }
    const reference = `CLM-SUP-${randomBytes(4).toString("hex").toUpperCase()}`;
    const ticket = await prisma.$transaction(async (tx) => {
      if (input.requestType === "PAID_CANCELLATION" && input.bookingId) {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${input.bookingId} FOR UPDATE`);
        const booking = await tx.booking.findFirst({
          where: { id: input.bookingId, customer: { userId } },
          select: { id: true, status: true, amountPaid: true },
        });
        if (!booking || ["CANCELLED", "REJECTED"].includes(booking.status)) {
          throw new Error("This booking is not eligible for a cancellation review.");
        }
        const payment = await tx.payment.findFirst({
          where: { bookingId: booking.id, status: { in: ["CREATED", "PENDING", "AUTHORIZED", "CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } },
          select: { id: true },
        });
        if (Number(booking.amountPaid) <= 0 && !payment) {
          throw new Error("This booking has no recorded or pending online payment. Use the regular booking cancellation option instead.");
        }
        const existing = await tx.supportTicket.findFirst({
          where: {
            requesterId: userId, bookingId: booking.id,
            subject: { startsWith: "[PAID CANCELLATION]" },
            status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER"] },
          },
          select: { id: true, reference: true },
        });
        if (existing) return existing;
      }
      const created = await tx.supportTicket.create({
        data: {
          reference, requesterId: userId, bookingId: input.bookingId || null,
          subject: input.requestType === "PAID_CANCELLATION" ? `[PAID CANCELLATION] ${input.subject}` : input.subject,
          priority: input.requestType === "PAID_CANCELLATION" ? "HIGH" : "NORMAL",
          messages: { create: { authorId: userId, body: input.message } },
        },
        select: { id: true, reference: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: input.requestType === "PAID_CANCELLATION" ? "booking.paid_cancellation.review_requested" : "support.ticket.open",
          entityType: "SupportTicket",
          entityId: created.id,
          metadata: { reference, bookingId: input.bookingId || null, subject: input.subject, requestType: input.requestType ?? "GENERAL" },
        },
      });
      const staff = await tx.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, status: "ACTIVE", deletedAt: null },
        select: { id: true },
        take: 100,
      });
      for (const admin of staff) {
        await createInAppNotification(tx, {
          userId: admin.id,
          type: "SUPPORT_UPDATE",
          title: input.requestType === "PAID_CANCELLATION" ? "Paid booking cancellation review required" : "New customer support request",
          body: input.requestType === "PAID_CANCELLATION" ? `Paid booking cancellation review ${reference} needs priority review.` : `A new support request ${reference} needs review.`,
          link: "/admin/support",
        });
      }
      return created;
    });
    return { ok: true, reference: ticket.reference, ticketId: ticket.id };
  } catch (error) {
    console.error("[support] ticket creation failed", error);
    const safeMessage = error instanceof Error && ["This booking is not eligible for a cancellation review.", "This booking has no recorded or pending online payment. Use the regular booking cancellation option instead."].includes(error.message) ? error.message : "We couldn't create your support request. Please try again.";
    return { ok: false, error: safeMessage };
  }
}

export async function replyToSupportTicket(userId: string, role: Role, input: SupportMessageInput): Promise<Result> {
  try {
    const staff = isStaff(role);
    const contactSignals = detectOffPlatformContact(input.message);
    if (contactSignals.length) {
      await prisma.auditLog.create({
        data: { actorId: userId, action: "support.off_platform_contact_blocked", entityType: "SupportTicket", entityId: input.ticketId, metadata: { signals: contactSignals } },
      }).catch(() => undefined);
      return { ok: false, error: "Please remove phone numbers, email addresses, UPI IDs or direct-payment requests. Keep support communication on Climento." };
    }
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "SupportTicket" WHERE "id" = ${input.ticketId} FOR UPDATE`);
      const ticket = await tx.supportTicket.findFirst({
        where: { id: input.ticketId, ...(staff ? {} : { requesterId: userId }) },
        select: { id: true, requesterId: true, assigneeId: true, status: true, reference: true },
      });
      if (!ticket) return { ok: false as const, error: "Support request not found." };
      if (ticket.status === "CLOSED") return { ok: false as const, error: "This request is closed. Create a new support request if you still need help." };

      const internalNote = staff && input.internalNote === "true";
      await tx.supportTicketMessage.create({ data: { ticketId: ticket.id, authorId: userId, body: input.message, isInternal: internalNote } });
      const nextStatus: TicketStatus = internalNote ? ticket.status : staff ? "WAITING_ON_CUSTOMER" : "IN_PROGRESS";
      if (!internalNote) await tx.supportTicket.update({ where: { id: ticket.id }, data: { status: nextStatus, closedAt: null } });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: internalNote ? "support.ticket.internal_note" : "support.ticket.reply",
          entityType: "SupportTicket",
          entityId: ticket.id,
          metadata: { reference: ticket.reference, staffReply: staff, internalNote, previousStatus: ticket.status, newStatus: nextStatus },
        },
      });
      if (internalNote) {
        // Staff-only notes are deliberately not visible or notified to the requester.
      } else if (staff) {
        await createInAppNotification(tx, {
          userId: ticket.requesterId, type: "SUPPORT_UPDATE", title: "Climento support replied",
          body: `There is a new reply on support request ${ticket.reference}.`, link: `/support/${ticket.id}`,
        });
      } else if (ticket.assigneeId) {
        await createInAppNotification(tx, {
          userId: ticket.assigneeId, type: "SUPPORT_UPDATE", title: "Customer replied to a support request",
          body: `A new reply was added to ${ticket.reference}.`, link: "/admin/support",
        });
      }
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[support] ticket reply failed", error);
    return { ok: false, error: "We couldn't send your reply. Please try again." };
  }
}

export async function updateSupportTicketStatus(userId: string, ticketId: string, status: TicketStatus): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "SupportTicket" WHERE "id" = ${ticketId} FOR UPDATE`);
      const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, requesterId: true, reference: true, status: true } });
      if (!ticket) return { ok: false as const, error: "Support request not found." };
      if (ticket.status === "CLOSED" && status !== "CLOSED") {
        return { ok: false as const, error: "Closed support requests cannot be reopened. Ask the customer to create a new request." };
      }
      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: { status, assigneeId: userId, closedAt: status === "CLOSED" ? new Date() : null },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: "support.ticket.status_update",
          entityType: "SupportTicket",
          entityId: ticket.id,
          metadata: { reference: ticket.reference, previousStatus: ticket.status, newStatus: status },
        },
      });
      await createInAppNotification(tx, {
        userId: ticket.requesterId, type: "SUPPORT_UPDATE", title: "Support request status updated",
        body: `Request ${ticket.reference} is now ${status.replaceAll("_", " ").toLowerCase()}.`,
        link: `/support/${ticket.id}`,
      });
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[support] status update failed", error);
    return { ok: false, error: "We couldn't update this support request. Please try again." };
  }
}

export async function updateSupportTicketPriority(userId: string, ticketId: string, priority: TicketPriority): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "SupportTicket" WHERE "id" = ${ticketId} FOR UPDATE`);
      const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, requesterId: true, reference: true, priority: true } });
      if (!ticket) return { ok: false as const, error: "Support request not found." };
      if (ticket.priority === priority) return { ok: true as const };
      await tx.supportTicket.update({ where: { id: ticket.id }, data: { priority, assigneeId: userId } });
      await tx.auditLog.create({
        data: { actorId: userId, action: "support.ticket.priority_update", entityType: "SupportTicket", entityId: ticket.id, metadata: { reference: ticket.reference, previousPriority: ticket.priority, newPriority: priority } },
      });
      await createInAppNotification(tx, {
        userId: ticket.requesterId, type: "SUPPORT_UPDATE", title: "Support request priority updated",
        body: `Request ${ticket.reference} has been marked ${priority.toLowerCase()} priority.`, link: `/support/${ticket.id}`,
      });
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[support] priority update failed", error);
    return { ok: false, error: "We couldn't update this priority. Please try again." };
  }
}
