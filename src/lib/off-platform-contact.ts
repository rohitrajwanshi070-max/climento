export type OffPlatformSignal = "PHONE_NUMBER" | "EMAIL_ADDRESS" | "UPI_ID" | "DIRECT_PAYMENT_REQUEST";

const patterns: Array<[OffPlatformSignal, RegExp]> = [
  ["PHONE_NUMBER", /(?:\+91[\s-]?)?[6-9]\d{9}\b/i],
  ["EMAIL_ADDRESS", /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i],
  ["UPI_ID", /\b[a-z0-9._-]{2,}@[a-z]{2,}\b/i],
  ["DIRECT_PAYMENT_REQUEST", /\b(pay\s+(?:me|directly|outside|personal)|direct\s+payment|outside\s+climento|without\s+platform|cash\s+to\s+(?:me|studio)|send\s+(?:money|payment)\s+(?:to\s+)?(?:my|our)|google\s*pay\s+me|phonepe\s+me|gpay\s+me)\b/i],
];

export function detectOffPlatformContact(text: string): OffPlatformSignal[] {
  return patterns.filter(([, pattern]) => pattern.test(text)).map(([signal]) => signal);
}
