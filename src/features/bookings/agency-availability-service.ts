import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { agencyMemberCan } from "@/lib/permissions";
import type { z } from "zod";
import { agencyAvailabilitySchema } from "./agency-schemas";
type Input = z.infer<typeof agencyAvailabilitySchema>;
function ist(date: string, time: string) { return new Date(`${date}T${time}:00+05:30`); }
async function agencyFor(userId: string) {
  const agency = await prisma.agency.findFirst({ where: { isActive: true, OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE" } } }] }, select: { id: true, ownerId: true, members: { where: { userId, status: "ACTIVE" }, take: 1, select: { role: true, status: true, permissions: true } } } });
  if (!agency) return null;
  if (agency.ownerId === userId) return agency;
  const member = agency.members[0];
  if (!member || !agencyMemberCan({ agencyId: agency.id, status: member.status, role: member.role, permissions: member.permissions }, agency.id, "agency.bookings.assign")) return null;
  return agency;
}
export async function listAgencyAvailability(userId: string) {
  const agency = await agencyFor(userId); if (!agency) return null;
  const now = new Date(), until = new Date(now.getTime() + 60 * 86400000);
  const [slots, members] = await Promise.all([
    prisma.availability.findMany({ where: { agencyId: agency.id, startsAt: { gte: now, lt: until } }, orderBy: { startsAt: "asc" }, select: { id: true, startsAt: true, endsAt: true, status: true, note: true, memberId: true, member: { select: { user: { select: { name: true } } } } } }),
    prisma.agencyMember.findMany({ where: { agencyId: agency.id, status: "ACTIVE", role: { not: "OWNER" } }, orderBy: { createdAt: "asc" }, select: { id: true, user: { select: { name: true } } } }),
  ]);
  return { slots, members, agencyId: agency.id };
}
export async function createAgencyAvailability(userId: string, input: Input) {
  const startsAt = ist(input.date, input.startTime), endsAt = ist(input.date, input.endTime);
  if (startsAt <= new Date()) return { ok: false as const, error: "Choose a future date and time." };
  return prisma.$transaction(async (tx) => {
    const agency = await tx.agency.findFirst({
      where: { isActive: true, OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE" } } }] },
      select: { id: true, ownerId: true, members: { where: { userId, status: "ACTIVE" }, take: 1, select: { role: true, status: true, permissions: true } } },
    });
    if (!agency) return { ok: false as const, error: "You do not have permission to manage agency availability." };
    if (agency.ownerId !== userId) {
      const member = agency.members[0];
      if (!member || !agencyMemberCan({ agencyId: agency.id, status: member.status, role: member.role, permissions: member.permissions }, agency.id, "agency.bookings.assign")) {
        return { ok: false as const, error: "You do not have permission to manage agency availability." };
      }
    }
    // Shared with agency booking-request creation to prevent a new slot from
    // overlapping a request inserted at the same time.
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${agency.id} AND "isActive" = TRUE FOR UPDATE`);
    const currentAgency = await tx.agency.findFirst({ where: { id: agency.id, isActive: true }, select: { id: true, ownerId: true } });
    if (!currentAgency) return { ok: false as const, error: "This agency is no longer active." };
    if (currentAgency.ownerId !== userId) {
      const member = await tx.agencyMember.findFirst({
        where: { agencyId: agency.id, userId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!member) return { ok: false as const, error: "Your agency availability permission has changed. Refresh and try again." };
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "AgencyMember" WHERE "id" = ${member.id} FOR UPDATE`);
      const currentMember = await tx.agencyMember.findFirst({
        where: { id: member.id, agencyId: agency.id, userId, status: "ACTIVE" },
        select: { id: true, agencyId: true, role: true, status: true, permissions: true },
      });
      if (!currentMember || !agencyMemberCan(currentMember, agency.id, "agency.bookings.assign")) {
        return { ok: false as const, error: "Your agency availability permission has changed. Refresh and try again." };
      }
    }
    let memberId: string | null = null;
    if (input.memberId) {
      const member = await tx.agencyMember.findFirst({
        where: { id: input.memberId, agencyId: agency.id, status: "ACTIVE", role: { not: "OWNER" } },
        select: { id: true },
      });
      if (!member) return { ok: false as const, error: "Choose an active team member from this agency." };
      if (input.status !== "BLOCKED") return { ok: false as const, error: "Team-member calendar entries must be marked unavailable." };
      memberId = member.id;
    }
    const [overlap, booking] = await Promise.all([
      tx.availability.findFirst({ where: { agencyId: agency.id, memberId, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } }, select: { id: true } }),
      memberId ? tx.booking.findFirst({ where: { assignedMemberId: memberId, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: endsAt }, endAt: { gt: startsAt } }, select: { id: true } }) : tx.booking.findFirst({ where: { agencyId: agency.id, status: { in: ["PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, startAt: { lt: endsAt }, endAt: { gt: startsAt } }, select: { id: true } }),
    ]);
    if (overlap) return { ok: false as const, error: "This time overlaps another agency calendar entry." };
    if (booking) return { ok: false as const, error: "A booking already occupies this time." };
    await tx.availability.create({ data: { agencyId: agency.id, memberId, startsAt, endsAt, status: input.status, note: input.note.trim() || null } });
    return { ok: true as const };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function deleteAgencyAvailability(userId: string, slotId: string) {
  const agency = await agencyFor(userId); if (!agency) return { ok: false as const, error: "You do not have permission to manage agency availability." };
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${agency.id} AND "isActive" = TRUE FOR UPDATE`);
    const currentAgency = await tx.agency.findFirst({ where: { id: agency.id, isActive: true }, select: { id: true, ownerId: true } });
    if (!currentAgency) return { ok: false as const, error: "This agency is no longer active." };
    if (currentAgency.ownerId !== userId) {
      const member = await tx.agencyMember.findFirst({
        where: { agencyId: agency.id, userId, status: "ACTIVE" },
        select: { id: true, agencyId: true, role: true, status: true, permissions: true },
      });
      if (!member || !agencyMemberCan(member, agency.id, "agency.bookings.assign")) {
        return { ok: false as const, error: "Your agency availability permission has changed. Refresh and try again." };
      }
    }
    const slot = await tx.availability.findFirst({ where: { id: slotId, agencyId: agency.id, startsAt: { gt: new Date() }, status: { not: "BOOKED" } }, select: { id: true, startsAt: true, endsAt: true } });
    if (!slot) return { ok: false as const, error: "This calendar entry cannot be removed." };
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${slot.id} FOR UPDATE`);
    const current = await tx.availability.findFirst({ where: { id: slot.id, agencyId: agency.id, status: { not: "BOOKED" } }, select: { id: true, startsAt: true, endsAt: true } });
    if (!current) return { ok: false as const, error: "This calendar entry has changed and cannot be removed." };
    const request = await tx.booking.findFirst({ where: { agencyId: agency.id, status: "PENDING", startAt: { lt: current.endsAt }, endAt: { gt: current.startsAt } }, select: { id: true } });
    if (request) return { ok: false as const, error: "Customers have requested this time. Process those booking requests before removing the slot." };
    await tx.availability.delete({ where: { id: current.id } });
    return { ok: true as const };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
