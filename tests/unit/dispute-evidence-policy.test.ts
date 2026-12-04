import { describe, expect, it } from "vitest";
import { getDisputeEvidenceRuleForFormat, getDisputeEvidenceRuleForMime, isValidDisputeEvidenceStorageKey, sanitizeDisputeEvidenceFileName } from "@/lib/dispute-evidence-policy";

describe("dispute evidence file policy", () => {
  it("allows only supported MIME types and enforces per-file size limits", () => {
    expect(getDisputeEvidenceRuleForMime("image/jpeg", 1024)?.resourceType).toBe("image");
    expect(getDisputeEvidenceRuleForMime("application/pdf", 10 * 1024 * 1024)?.resourceType).toBe("raw");
    expect(getDisputeEvidenceRuleForMime("image/svg+xml", 100)).toBeNull();
    expect(getDisputeEvidenceRuleForMime("video/mp4", 50 * 1024 * 1024 + 1)).toBeNull();
    expect(getDisputeEvidenceRuleForMime("image/png", 0)).toBeNull();
  });

  it("maps verified Cloudinary formats to their allowed resource types", () => {
    expect(getDisputeEvidenceRuleForFormat("pdf")?.resourceType).toBe("raw");
    expect(getDisputeEvidenceRuleForFormat("mp4")?.mimeType).toBe("video/mp4");
    expect(getDisputeEvidenceRuleForFormat("svg")).toBeNull();
  });

  it("sanitizes path separators and control characters in file names", () => {
    expect(sanitizeDisputeEvidenceFileName("../private\\report.pdf")).toBe(".._private_report.pdf");
    expect(sanitizeDisputeEvidenceFileName("\u0000")).toBe("evidence");
  });

  it("accepts only UUID-backed keys inside the target dispute folder", () => {
    expect(isValidDisputeEvidenceStorageKey("climento/disputes/d1/123e4567-e89b-12d3-a456-426614174000", "d1")).toBe(true);
    expect(isValidDisputeEvidenceStorageKey("climento/disputes/d2/123e4567-e89b-12d3-a456-426614174000", "d1")).toBe(false);
    expect(isValidDisputeEvidenceStorageKey("climento/disputes/d1/../other", "d1")).toBe(false);
  });
});
