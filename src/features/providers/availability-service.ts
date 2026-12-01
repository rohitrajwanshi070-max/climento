import "server-only";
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
  const provider = await prisma.provider.findUnique({ where: { userId }, select: { id: true } });
  if (!provider) return { ok: false as const, error: "Professional profile not found." };

  const startsAt = toIndiaDateTime(input.date, input.startTime);
  const endsAt = toIndiaDateTime(input.date, input.endTime);
  const now = new Date();
  if (startsAt <= now) return { ok: false as const, error: "Choose a future date and time." };

  const [overlappingSlot, overlappingBooking] = await Promise.all([
    prisma.availability.findFirst({
      where: { providerId: provider.id, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
      select: { id: true },
    }),
    prisma.booking.findFirst({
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

  await prisma.availability.create({
    data: {
      providerId: provider.id,
      startsAt,
      endsAt,
      status: input.status,
      note: input.note.trim() || null,
    },
  });
  return { ok: true as const };
}

export async function deleteProviderAvailability(userId: string, slotId: string) {
  const slot = await prisma.availability.findFirst({
    where: { id: slotId, provider: { userId }, startsAt: { gt: new Date() }, status: { not: "BOOKED" } },
    select: { id: true },
  });
  if (!slot) return { ok: false as const, error: "This calendar entry cannot be removed. It may be past, booked or not yours." };
  await prisma.availability.delete({ where: { id: slot.id } });
  return { ok: true as const };
}
