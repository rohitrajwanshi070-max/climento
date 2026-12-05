export type OffPlatformSignal = "PHONE_NUMBER" | "EMAIL_ADDRESS" | "UPI_ID" | "DIRECT_PAYMENT_REQUEST";

const patterns: Array<[OffPlatformSignal, RegExp]> = [
  // Accept common formatting (spaces, brackets, dots and hyphens) so a phone
  // number cannot bypass the booking-chat guard simply by being split up.
  ["PHONE_NUMBER", /(?:\+91[\s().-]*)?(?:[6-9](?:[\s().-]*\d){9})\b/i],
  ["EMAIL_ADDRESS", /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i],
  ["EMAIL_ADDRESS", /\b[A-Z0-9._%+-]+\s+(?:at|\(at\))\s+[A-Z0-9.-]+\s+(?:dot|\(dot\))\s+[A-Z]{2,}\b/i],
  ["UPI_ID", /\b[a-z0-9._-]{2,}@[a-z]{2,}\b/i],
  ["UPI_ID", /\b[a-z0-9._-]{2,}\s+(?:at|\(at\))\s+[a-z]{2,}\b/i],
  ["DIRECT_PAYMENT_REQUEST", /\b(?:pay\s+(?:me|directly|outside|personal)|direct\s+payment|outside\s+climento|without\s+platform|cash\s+to\s+(?:me|studio)|send\s+(?:money|payment)\s+(?:to\s+)?(?:my|our)|google\s*pay\s+me|phonepe\s+me|gpay\s+me|scan\s+(?:my|our)\s+qr|send\s+(?:it\s+)?to\s+my\s+(?:bank\s+)?account|bank\s+transfer\s+to\s+me|pay\s+on\s+(?:my\s+)?personal\s+upi|whatsapp\s+me\s+(?:at|on))\b/i],
];

function normalizeForDetection(value: string): string {
  return value
    .normalize("NFKC")
    // Remove zero-width characters sometimes inserted to split addresses.
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    // Normalize common bracketed spellings without changing ordinary prose.
    .replace(/\[(?:at)\]/gi, "@")
    .replace(/\[(?:dot)\]/gi, ".");
}

export function detectOffPlatformContact(text: string): OffPlatformSignal[] {
  const normalized = normalizeForDetection(text);
  return patterns.filter(([, pattern]) => pattern.test(normalized)).map(([signal]) => signal);
}
