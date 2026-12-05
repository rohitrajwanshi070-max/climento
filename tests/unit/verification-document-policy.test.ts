import { describe, expect, it } from "vitest";
import { getVerificationDocumentRule, isValidVerificationStorageKey, parseIdentityRetentionDays, sanitizeVerificationDocumentName } from "@/lib/verification-document-policy";

describe("private verification document policy", () => {
  it("allows only PDF, JPEG and PNG within 10 MB", () => {
    expect(getVerificationDocumentRule("application/pdf", 1024)?.resourceType).toBe("raw");
    expect(getVerificationDocumentRule("image/jpeg", 1024)?.resourceType).toBe("image");
    expect(getVerificationDocumentRule("image/png", 10 * 1024 * 1024)?.mimeType).toBe("image/png");
    expect(getVerificationDocumentRule("image/svg+xml", 100)).toBeNull();
    expect(getVerificationDocumentRule("application/pdf", 10 * 1024 * 1024 + 1)).toBeNull();
    expect(getVerificationDocumentRule("image/png", 0)).toBeNull();
  });
  it("rejects storage keys outside the request folder", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    expect(isValidVerificationStorageKey(`climento/verification/request-1/${id}`, "request-1")).toBe(true);
    expect(isValidVerificationStorageKey(`climento/verification/request-2/${id}`, "request-1")).toBe(false);
    expect(isValidVerificationStorageKey(`climento/verification/request-1/../${id}`, "request-1")).toBe(false);
  });
  it("sanitizes names and validates explicit retention periods", () => {
    expect(sanitizeVerificationDocumentName("../identity\\secret.pdf")).not.toContain("/");
    expect(parseIdentityRetentionDays("365")).toBe(365);
    expect(parseIdentityRetentionDays("29")).toBeNull();
    expect(parseIdentityRetentionDays("3651")).toBeNull();
    expect(parseIdentityRetentionDays("forever")).toBeNull();
    expect(parseIdentityRetentionDays(undefined)).toBeNull();
  });
});
