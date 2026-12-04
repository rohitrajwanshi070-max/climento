export type DisputeEvidenceRule = { resourceType: "image" | "video" | "raw"; formats: string; mimeType: string; maxBytes: number };

const MIME_RULES: Record<string, DisputeEvidenceRule> = {
  "image/jpeg": { resourceType: "image", formats: "jpg,jpeg", mimeType: "image/jpeg", maxBytes: 10 * 1024 * 1024 },
  "image/png": { resourceType: "image", formats: "png", mimeType: "image/png", maxBytes: 10 * 1024 * 1024 },
  "image/webp": { resourceType: "image", formats: "webp", mimeType: "image/webp", maxBytes: 10 * 1024 * 1024 },
  "video/mp4": { resourceType: "video", formats: "mp4", mimeType: "video/mp4", maxBytes: 50 * 1024 * 1024 },
  "video/quicktime": { resourceType: "video", formats: "mov", mimeType: "video/quicktime", maxBytes: 50 * 1024 * 1024 },
  "video/webm": { resourceType: "video", formats: "webm", mimeType: "video/webm", maxBytes: 50 * 1024 * 1024 },
  "application/pdf": { resourceType: "raw", formats: "pdf", mimeType: "application/pdf", maxBytes: 10 * 1024 * 1024 },
};

const FORMAT_RULES: Record<string, DisputeEvidenceRule> = Object.values(MIME_RULES).reduce((result, rule) => {
  for (const format of rule.formats.split(",")) result[format] = rule;
  return result;
}, {} as Record<string, DisputeEvidenceRule>);

export function getDisputeEvidenceRuleForMime(mimeType: string, sizeBytes: number): DisputeEvidenceRule | null {
  const rule = MIME_RULES[mimeType];
  return rule && Number.isSafeInteger(sizeBytes) && sizeBytes > 0 && sizeBytes <= rule.maxBytes ? rule : null;
}

export function getDisputeEvidenceRuleForFormat(format: string): DisputeEvidenceRule | null {
  return FORMAT_RULES[format.toLowerCase()] ?? null;
}

export function sanitizeDisputeEvidenceFileName(value: string): string {
  const sanitized = value.replaceAll("\\", "_").replace(/[\/\x00-\x1f\x7f]/g, "_").trim().slice(0, 180);
  return sanitized.replace(/[_\s]/g, "") ? sanitized : "evidence";
}

export function isValidDisputeEvidenceStorageKey(value: string, disputeId: string): boolean {
  const prefix = `climento/disputes/${disputeId}/`;
  return value.startsWith(prefix) &&
    value.split("/").every((part) => Boolean(part) && part !== "." && part !== ".." && /^[A-Za-z0-9_-]+$/.test(part)) &&
    /^[0-9a-f-]{36}$/i.test(value.slice(prefix.length));
}
