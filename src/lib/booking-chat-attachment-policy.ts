export type BookingChatAttachmentRule = { resourceType: "image" | "raw"; mediaType: "IMAGE" | "DOCUMENT"; formats: string; mimeType: string; maxBytes: number };
const RULES: Record<string, BookingChatAttachmentRule> = {
  "image/jpeg": { resourceType: "image", mediaType: "IMAGE", formats: "jpg,jpeg", mimeType: "image/jpeg", maxBytes: 10 * 1024 * 1024 },
  "image/png": { resourceType: "image", mediaType: "IMAGE", formats: "png", mimeType: "image/png", maxBytes: 10 * 1024 * 1024 },
  "image/webp": { resourceType: "image", mediaType: "IMAGE", formats: "webp", mimeType: "image/webp", maxBytes: 10 * 1024 * 1024 },
  "application/pdf": { resourceType: "raw", mediaType: "DOCUMENT", formats: "pdf", mimeType: "application/pdf", maxBytes: 10 * 1024 * 1024 },
};
export function getBookingChatAttachmentRule(mimeType: string, sizeBytes: number): BookingChatAttachmentRule | null {
  const rule = RULES[mimeType.toLowerCase()];
  return rule && Number.isSafeInteger(sizeBytes) && sizeBytes > 0 && sizeBytes <= rule.maxBytes ? rule : null;
}
export function isValidBookingChatStorageKey(value: string, bookingId: string): boolean {
  const prefix = `climento/bookings/${bookingId}/chat/`;
  return value.startsWith(prefix) && value.split("/").every((part) => Boolean(part) && part !== "." && part !== ".." && /^[A-Za-z0-9_-]+$/.test(part)) && /^[0-9a-f-]{36}$/i.test(value.slice(prefix.length));
}
export function sanitizeBookingChatFileName(value: string): string {
  const clean = value.replaceAll("\\", "_").replace(/[\/\x00-\x1f\x7f]/g, "_").trim().slice(0, 160);
  return clean.replace(/[_\s]/g, "") ? clean : "attachment";
}
