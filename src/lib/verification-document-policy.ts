const MAX_BYTES = 10 * 1024 * 1024;
const RULES: Record<string, { format: string; resourceType: "image" | "raw" }> = {
  "application/pdf": { format: "pdf", resourceType: "raw" },
  "image/jpeg": { format: "jpg,jpeg", resourceType: "image" },
  "image/png": { format: "png", resourceType: "image" },
};
export function getVerificationDocumentRule(mimeType: string, sizeBytes: number) {
  const rule = RULES[mimeType.toLowerCase()];
  return rule && Number.isSafeInteger(sizeBytes) && sizeBytes > 0 && sizeBytes <= MAX_BYTES ? { ...rule, mimeType: mimeType.toLowerCase(), maxBytes: MAX_BYTES } : null;
}
export function sanitizeVerificationDocumentName(value: string) {
  const clean = value.replaceAll("\\", "_").replace(/[\/\x00-\x1f\x7f]/g, "_").trim().slice(0, 160);
  return clean.replace(/[_\s]/g, "") ? clean : "identity-document";
}
export function isValidVerificationStorageKey(value: string, requestId: string) {
  const prefix = `climento/verification/${requestId}/`;
  return value.startsWith(prefix) && value.split("/").every((part) => Boolean(part) && part !== "." && part !== ".." && /^[A-Za-z0-9_-]+$/.test(part)) && /^[0-9a-f-]{36}$/i.test(value.slice(prefix.length));
}
export function parseIdentityRetentionDays(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const days = Number(value);
  return Number.isSafeInteger(days) && days >= 30 && days <= 3650 ? days : null;
}
