import "server-only";
import { prisma } from "@/lib/prisma";

export async function getAgencyBookingWorkspace(userId: string) {
  const agency = await prisma.agency.findFirst({
    where: { isActive: true, OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE", permissions: { has: "agency.bookings.view" } } } }] },
    select: { id: true, ownerId: true, name: true, members: { where: { status: "ACTIVE" }, orderBy: { createdAt: "asc" }, select: { id: true, role: true, user: { select: { name: true } } } } },
  });
  if (!agency) return null;
  const currentMembership = agency.ownerId === userId ? null : await prisma.agencyMember.findFirst({ where: { agencyId: agency.id, userId, status: "ACTIVE" }, select: { permissions: true } });
  const canManage = agency.ownerId === userId || Boolean(currentMembership?.permissions.includes("agency.bookings.assign"));
  const bookings = await prisma.booking.findMany({
    where: { agencyId: agency.id }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 60,
    select: { id: true, reference: true, status: true, eventName: true, eventNotes: true, guestCount: true, startAt: true, endAt: true, venueName: true, venueAddress: true, totalAmount: true, createdAt: true, assignedMemberId: true, service: { select: { title: true } }, servicePackage: { select: { name: true } }, disputes: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, reason: true, description: true, status: true, resolution: true, createdAt: true, messages: { orderBy: { createdAt: "asc" }, take: 50, select: { id: true, body: true, evidenceNotes: true, createdAt: true, author: { select: { name: true, role: true } } } }, evidence: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, format: true, sizeBytes: true, createdAt: true, uploadedBy: { select: { name: true } } } } } }, customer: { select: { user: { select: { name: true } } } }, assignedMember: { select: { id: true, status: true, user: { select: { id: true, name: true } } } } },
  });
  return { agencyId: agency.id, isOwner: agency.ownerId === userId, canManage, members: agency.members.filter(m => m.role !== "OWNER").map(m => ({ id: m.id, name: m.user.name, role: m.role })), bookings: bookings.map(b => ({ ...b, totalAmount: b.totalAmount.toString(), customerName: b.customer.user.name, assignedMemberName: b.assignedMember?.user.name ?? null, canChat: agency.ownerId === userId || (b.assignedMember?.status === "ACTIVE" && b.assignedMember.user.id === userId) })) };
}
