import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { detectOffPlatformContact } from "@/lib/off-platform-contact";
import { isMessageRead } from "@/lib/message-read-state";
import { publishBookingChatEvent } from "./ably";
import type { SendBookingMessageInput } from "./schemas";

type Result = { ok: true } | { ok: false; error: string };

async function getBookingChatAccess(
  tx: Prisma.TransactionClient,
  userId: string,
  bookingId: string,
) {
  const booking = await tx.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      reference: true,
      status: true,
      eventName: true,
      customer: { select: { userId: true, user: { select: { name: true } } } },
      provider: { select: { userId: true, displayName: true } },
      agency: { select: { ownerId: true, name: true } },
      assignedMember: { select: { userId: true, status: true, user: { select: { name: true } } } },
      service: { select: { title: true } },
      conversation: { select: { id: true } },
    },
  });
  if (!booking || booking.status === "REJECTED") return null;

  const participantIds = new Set<string>([booking.customer.userId]);
  if (booking.provider?.userId) participantIds.add(booking.provider.userId);
  if (booking.agency?.ownerId) participantIds.add(booking.agency.ownerId);
  if (booking.assignedMember?.status === "ACTIVE") participantIds.add(booking.assignedMember.userId);
  if (!participantIds.has(userId)) return null;

  return { booking, participantIds: [...participantIds] };
}

async function ensureConversation(
  tx: Prisma.TransactionClient,
  bookingId: string,
  participantIds: string[],
) {
  const conversation = await tx.conversation.upsert({
    where: { bookingId },
    create: {
      bookingId,
      participants: { create: participantIds.map((userId) => ({ userId })) },
    },
    update: {},
    select: { id: true },
  });
  await tx.conversationParticipant.createMany({
    data: participantIds.map((userId) => ({ conversationId: conversation.id, userId })),
    skipDuplicates: true,
  });
  return conversation;
}

export async function getBookingConversation(userId: string, bookingId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const access = await getBookingChatAccess(tx, userId, bookingId);
    if (!access) return null;
    const conversation = await ensureConversation(tx, bookingId, access.participantIds);
    const participant = await tx.conversationParticipant.findFirst({
      where: { conversationId: conversation.id, userId },
      select: { id: true, lastReadAt: true },
    });
    if (!participant) return null;

    const [messages, total, unreadIncoming, attachments] = await Promise.all([
      tx.message.findMany({
        where: { conversationId: conversation.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 51,
        select: { id: true, body: true, createdAt: true, editedAt: true, deletedAt: true, senderId: true, sender: { select: { name: true } } },
      }),
      tx.message.count({ where: { conversationId: conversation.id } }),
      tx.message.count({
        where: {
          conversationId: conversation.id,
          senderId: { not: userId },
          createdAt: { gt: participant.lastReadAt ?? new Date(0) },
        },
      }),
      tx.mediaAsset.findMany({ where: { bookingId: access.booking.id, visibility: "PRIVATE", status: "READY" }, orderBy: { createdAt: "asc" }, take: 50, select: { id: true, type: true, mimeType: true, sizeBytes: true, altText: true, createdAt: true, owner: { select: { name: true } } } }),
    ]);
    await tx.conversationParticipant.update({
      where: { id: participant.id },
      data: { lastReadAt: new Date() },
    });
    const otherParticipants = await tx.conversationParticipant.findMany({
      where: { conversationId: conversation.id, userId: { not: userId } },
      select: { lastReadAt: true, user: { select: { name: true } } },
    });
    const latestOwnMessage = messages.find((message) => message.senderId === userId);
    const readBy = latestOwnMessage
      ? otherParticipants
          .filter((item) => isMessageRead(latestOwnMessage.createdAt, item.lastReadAt))
          .map((item) => item.user.name)
      : [];

    return {
      channelName: `climento-booking-${conversation.id}`,
      shouldPublishRead: unreadIncoming > 0,
      data: {
        booking: {
          id: access.booking.id,
          reference: access.booking.reference,
          eventName: access.booking.eventName,
          serviceTitle: access.booking.service.title,
          customerName: access.booking.customer.user.name,
          professionalName: access.booking.provider?.displayName ?? access.booking.agency?.name ?? "Creative professional",
        },
        currentUserId: userId,
        readBy,
        messages: messages.slice(0, 50).reverse(),
        attachments,
        hasMore: total > 50,
      },
    };
  });

  if (!result) return null;
  if (result.shouldPublishRead) {
    await publishBookingChatEvent(result.channelName, "read", { readerId: userId }).catch((error) => {
      console.error("[messaging] Ably read-receipt publish failed", error);
    });
  }
  return { ...result.data, channelName: result.channelName };
}

export async function getBookingRealtimeChannel(userId: string, bookingId: string): Promise<string | null> {
  return prisma.$transaction(async (tx) => {
    const access = await getBookingChatAccess(tx, userId, bookingId);
    if (!access) return null;
    const conversation = await ensureConversation(tx, bookingId, access.participantIds);
    return `climento-booking-${conversation.id}`;
  });
}

export async function loadOlderBookingMessages(userId: string, bookingId: string, beforeMessageId: string) {
  return prisma.$transaction(async (tx) => {
    const access = await getBookingChatAccess(tx, userId, bookingId);
    if (!access?.booking.conversation?.id) return null;
    const conversationId = access.booking.conversation.id;
    const participant = await tx.conversationParticipant.findFirst({
      where: { conversationId, userId },
      select: { id: true },
    });
    if (!participant) return null;
    const cursor = await tx.message.findFirst({
      where: { id: beforeMessageId, conversationId },
      select: { createdAt: true, id: true },
    });
    if (!cursor) return { messages: [], hasMore: false };
    const rows = await tx.message.findMany({
      where: {
        conversationId,
        OR: [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 51,
      select: { id: true, body: true, createdAt: true, editedAt: true, deletedAt: true, senderId: true, sender: { select: { name: true } } },
    });
    return { messages: rows.slice(0, 50).reverse(), hasMore: rows.length > 50 };
  });
}

export async function sendBookingMessage(userId: string, input: SendBookingMessageInput): Promise<Result> {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const access = await getBookingChatAccess(tx, userId, input.bookingId);
      if (!access) return { ok: false as const, error: "You do not have access to this booking conversation." };
      const conversation = await ensureConversation(tx, input.bookingId, access.participantIds);
      const participant = await tx.conversationParticipant.findFirst({
        where: { conversationId: conversation.id, userId },
        select: { id: true },
      });
      if (!participant) return { ok: false as const, error: "You do not have access to this conversation." };

      const body = input.body.trim();
      const offPlatformSignals = detectOffPlatformContact(body);
      if (offPlatformSignals.length > 0) {
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: "messaging.off_platform_blocked",
            entityType: "BookingConversation",
            entityId: conversation.id,
            metadata: {
              bookingId: input.bookingId,
              bookingReference: access.booking.reference,
              signals: offPlatformSignals,
            },
          },
        });
        return {
          ok: false as const,
          error: "For payment safety, don't share phone numbers, email addresses, UPI IDs or request direct payments in booking chat. Keep booking communication and payments on Climento.",
        };
      }
      const message = await tx.message.create({
        data: { conversationId: conversation.id, senderId: userId, body },
        select: { id: true },
      });
      const now = new Date();
      await tx.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: now },
      });
      const recipients = access.participantIds.filter((id) => id !== userId);
      for (const recipientId of recipients) {
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "MESSAGE_RECEIVED",
          title: "New booking message",
          body: `A new message was sent about booking ${access.booking.reference}.`,
          link: `/messages/${input.bookingId}`,
        });
      }
      return {
        ok: true as const,
        messageId: message.id,
        channelName: `climento-booking-${conversation.id}`,
      };
    });

    if (!result.ok) return result;
    await publishBookingChatEvent(result.channelName, "message", {
      messageId: result.messageId,
      senderId: userId,
    }).catch((error) => {
      console.error("[messaging] Ably message publish failed", error);
    });
    return { ok: true };
  } catch (error) {
    console.error("[messaging] sending booking message failed", error);
    return { ok: false, error: "We couldn't send your message. Please try again." };
  }
}

export async function editBookingMessage(userId: string, messageId: string, body: string): Promise<Result> {
  const clean = body.trim();
  if (!clean || clean.length > 4000) return { ok: false, error: "Messages must contain 1–4,000 characters." };
  try {
    const result = await prisma.$transaction(async (tx) => {
      const message = await tx.message.findFirst({
        where: { id: messageId, senderId: userId, deletedAt: null },
        select: { id: true, body: true, createdAt: true, conversation: { select: { id: true, bookingId: true } } },
      });
      if (!message) return { ok: false as const, error: "Message not found or you cannot edit it." };
      if (!message.conversation.bookingId) return { ok: false as const, error: "This message is not linked to an active booking conversation." };
      const access = await getBookingChatAccess(tx, userId, message.conversation.bookingId);
      if (!access || !access.participantIds.includes(userId)) return { ok: false as const, error: "You no longer have access to this booking conversation." };
      if (Date.now() - message.createdAt.getTime() > 15 * 60 * 1000) return { ok: false as const, error: "Messages can only be edited within 15 minutes of sending." };
      const signals = detectOffPlatformContact(clean);
      if (signals.length) {
        await tx.auditLog.create({ data: { actorId: userId, action: "messaging.off_platform_edit_blocked", entityType: "Message", entityId: message.id, metadata: { bookingId: message.conversation.bookingId, signals } } });
        return { ok: false as const, error: "Contact details and direct-payment requests are not allowed in booking chat." };
      }
      await tx.message.update({ where: { id: message.id }, data: { body: clean, editedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: userId, action: "messaging.message_edited", entityType: "Message", entityId: message.id, metadata: { bookingId: message.conversation.bookingId } } });
      return { ok: true as const, channelName: `climento-booking-${message.conversation.id}` };
    });
    if (!result.ok) return result;
    await publishBookingChatEvent(result.channelName, "message-updated", { messageId, senderId: userId }).catch((error) => {
      console.error("[messaging] Ably edit publish failed", error);
    });
    return { ok: true };
  } catch (error) {
    console.error("[messaging] editing booking message failed", error);
    return { ok: false, error: "We couldn't edit this message. Please try again." };
  }
}

export async function deleteBookingMessage(userId: string, messageId: string): Promise<Result> {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const message = await tx.message.findFirst({
        where: { id: messageId, senderId: userId, deletedAt: null },
        select: { id: true, createdAt: true, conversation: { select: { id: true, bookingId: true } } },
      });
      if (!message) return { ok: false as const, error: "Message not found or you cannot delete it." };
      if (!message.conversation.bookingId) return { ok: false as const, error: "This message is not linked to an active booking conversation." };
      const access = await getBookingChatAccess(tx, userId, message.conversation.bookingId);
      if (!access || !access.participantIds.includes(userId)) return { ok: false as const, error: "You no longer have access to this booking conversation." };
      if (Date.now() - message.createdAt.getTime() > 15 * 60 * 1000) return { ok: false as const, error: "Messages can only be deleted within 15 minutes of sending." };
      await tx.message.update({ where: { id: message.id }, data: { body: "This message was deleted.", deletedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: userId, action: "messaging.message_deleted", entityType: "Message", entityId: message.id, metadata: { bookingId: message.conversation.bookingId } } });
      return { ok: true as const, channelName: `climento-booking-${message.conversation.id}` };
    });
    if (!result.ok) return result;
    await publishBookingChatEvent(result.channelName, "message-deleted", { messageId, senderId: userId }).catch((error) => {
      console.error("[messaging] Ably delete publish failed", error);
    });
    return { ok: true };
  } catch (error) {
    console.error("[messaging] deleting booking message failed", error);
    return { ok: false, error: "We couldn't delete this message. Please try again." };
  }
}
