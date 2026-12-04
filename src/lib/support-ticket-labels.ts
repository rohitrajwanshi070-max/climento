const PAID_CANCELLATION_PREFIX = "[PAID CANCELLATION]";

export function isPaidCancellationTicket(subject: string): boolean {
  return subject.startsWith(PAID_CANCELLATION_PREFIX);
}

export function displaySupportTicketSubject(subject: string): string {
  return isPaidCancellationTicket(subject)
    ? subject.slice(PAID_CANCELLATION_PREFIX.length).trim()
    : subject;
}
