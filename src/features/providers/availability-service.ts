import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { z } from "zod";
import { availabilitySlotSchema } from "./availability-schemas";

type SlotInput = z.infer<typeof availabilitySlotSchema>;

function toIndiaDateTime(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:30`);
}

export async function listProviderAvailability(userId: string) {
  const provider = await prisma.provider.findUnique({ where: { userId }, select: { id: true } });
  if (!provider) return { slots: [], hasProfile: false };

  const now = new Date();
  const until = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  const slots = await prisma.availability.findMany({
    where: { providerId: provider.id, startsAt: { gte: now, lt: until } },
    orderBy: { startsAt: "asc" },
    select: { id: true, startsAt: true, endsAt: true, status: true, note: true },
  });
  return { slots, hasProfile: true };
}

export async function createProviderAvailability(userId: string, input: SlotInput) {
  const startsAt = toIndiaDateTime(input.date, input.startTime);
  const endsAt = toIndiaDateTime(input.date, input.endTime);
  if (startsAt <= new Date()) return { ok: false as const, error: "Choose a future date and time." };

  return prisma.$transaction(async (tx) => {
    const provider = await tx.provider.findUnique({ where: { userId }, select: { id: true } });
    if (!provider) return { ok: false as const, error: "Professional profile not found." };

    // Same owner lock is taken by booking-request creation. This closes the
    // check-then-insert race between calendar edits and incoming requests.
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Provider" WHERE "id" = ${provider.id} FOR UPDATE`);
    const [overlappingSlot, overlappingBooking] = await Promise.all([
      tx.availability.findFirst({
        where: { providerId: provider.id, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
        select: { id: true },
      }),
      tx.booking.findFirst({
        where: {
          providerId: provider.id,
          status: { in: ["PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
          startAt: { lt: endsAt },
          endAt: { gt: startsAt },
        },
        select: { id: true },
      }),
    ]);
    if (overlappingSlot) return { ok: false as const, error: "This time overlaps another calendar entry. Choose a different time." };
    if (overlappingBooking) return { ok: false as const, error: "A customer booking already occupies this time." };

    await tx.availability.create({
      data: { providerId: provider.id, startsAt, endsAt, status: input.status, note: input.note.trim() || null },
    });
    return { ok: true as const };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function deleteProviderAvailability(userId: string, slotId: string) {
  return prisma.$transaction(async (tx) => {
    const provider = await tx.provider.findUnique({ where: { userId }, select: { id: true } });
    if (!provider) return { ok: false as const, error: "Professional profile not found." };
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Provider" WHERE "id" = ${provider.id} FOR UPDATE`);
    const slot = await tx.availability.findFirst({
      where: { id: slotId, providerId: provider.id, startsAt: { gt: new Date() }, status: { not: "BOOKED" } },
      select: { id: true, startsAt: true, endsAt: true },
    });
    if (!slot) return { ok: false as const, error: "This calendar entry cannot be removed. It may be past, booked or not yours." };
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${slot.id} FOR UPDATE`);
    const current = await tx.availability.findFirst({
      where: { id: slot.id, providerId: provider.id, status: { not: "BOOKED" }, startsAt: { gt: new Date() } },
      select: { id: true, startsAt: true, endsAt: true },
    });
    if (!current) return { ok: false as const, error: "This calendar entry has changed and cannot be removed." };
    const pendingReschedule = await tx.rescheduleRequest.findFirst({
      where: { proposedAvailabilityId: current.id, status: "PENDING" },
      select: { id: true },
    });
    if (pendingReschedule) return { ok: false as const, error: "A customer has requested this time for a reschedule. Process that request before removing the slot." };
    const pending = await tx.booking.findFirst({
      where: { providerId: provider.id, status: "PENDING", startAt: { lt: current.endsAt }, endAt: { gt: current.startsAt } },
      select: { id: true },
    });
    if (pending) return { ok: false as const, error: "A customer has requested this time. Process the booking request before removing the slot." };
    await tx.availability.delete({ where: { id: current.id } });
    return { ok: true as const };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
