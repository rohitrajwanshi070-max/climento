/** A participant has seen a message when their conversation read cursor reaches it. */
export function isMessageRead(messageCreatedAt: Date, participantLastReadAt: Date | null): boolean {
  return participantLastReadAt !== null && participantLastReadAt.getTime() >= messageCreatedAt.getTime();
}
