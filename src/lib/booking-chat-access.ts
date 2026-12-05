type BookingChatAccessShape = {
  status: string;
  customer: { userId: string };
  provider?: { userId: string | null } | null;
  agency?: { ownerId: string } | null;
  assignedMember?: { userId: string; status: string } | null;
};

/** Return only booking participants. Agency membership alone never grants chat access. */
export function getBookingChatParticipantIds(booking: BookingChatAccessShape | null, userId: string): string[] | null {
  if (!booking || booking.status === "REJECTED") return null;
  const participants = new Set<string>([booking.customer.userId]);
  if (booking.provider?.userId) participants.add(booking.provider.userId);
  if (booking.agency?.ownerId) participants.add(booking.agency.ownerId);
  if (booking.assignedMember?.status === "ACTIVE") participants.add(booking.assignedMember.userId);
  return participants.has(userId) ? [...participants] : null;
}
