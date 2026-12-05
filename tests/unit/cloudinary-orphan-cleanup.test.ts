import { describe, expect, it } from "vitest";
import { cloudinaryDestroyParams, getCloudinaryCleanupCursor, isEligibleCloudinaryOrphan } from "@/lib/cloudinary-orphan-cleanup";

const cutoff = new Date("2026-12-03T00:00:00.000Z");

describe("Cloudinary dispute orphan cleanup policy", () => {
  it("resumes only the matching unfinished resource cursor", () => {
    expect(getCloudinaryCleanupCursor({ resourceType: "image", nextCursor: "page-2", completed: false }, "image")).toBe("page-2");
    expect(getCloudinaryCleanupCursor({ resourceType: "video", nextCursor: "page-2", completed: false }, "image")).toBeUndefined();
    expect(getCloudinaryCleanupCursor({ resourceType: "image", nextCursor: "page-2", completed: true }, "image")).toBeUndefined();
    expect(getCloudinaryCleanupCursor({ resourceType: "image", nextCursor: null, completed: false }, "image")).toBeUndefined();
    expect(getCloudinaryCleanupCursor(null, "image")).toBeUndefined();
    expect(getCloudinaryCleanupCursor(["page-2"], "image")).toBeUndefined();
  });

  it("accepts only old authenticated Climento dispute assets without a DB reference", () => {
    expect(isEligibleCloudinaryOrphan({ public_id: "climento/disputes/d1/file", type: "authenticated", created_at: "2026-12-01T00:00:00Z" }, new Set(), cutoff)).toBe(true);
  });

  it("retains recent, referenced, non-private and out-of-scope assets", () => {
    const old = { public_id: "climento/disputes/d1/file", type: "authenticated", created_at: "2026-12-01T00:00:00Z" };
    expect(isEligibleCloudinaryOrphan({ ...old, created_at: "2026-12-03T00:00:01Z" }, new Set(), cutoff)).toBe(false);
    expect(isEligibleCloudinaryOrphan(old, new Set([old.public_id]), cutoff)).toBe(false);
    expect(isEligibleCloudinaryOrphan({ ...old, type: "upload" }, new Set(), cutoff)).toBe(false);
    expect(isEligibleCloudinaryOrphan({ ...old, public_id: "other/folder/file" }, new Set(), cutoff)).toBe(false);
  });

  it("rejects malformed, traversal-like and control-character public IDs", () => {
    const old = { type: "authenticated", created_at: "2026-12-01T00:00:00Z" };
    for (const public_id of [
      "climento/disputes/",
      "climento/disputes//file",
      "climento/disputes/./file",
      "climento/disputes/../other/file",
      "climento/disputes/d1\\file",
      "climento/disputes/d1/fi\u0000le",
    ]) {
      expect(isEligibleCloudinaryOrphan({ ...old, public_id }, new Set(), cutoff)).toBe(false);
    }
    expect(isEligibleCloudinaryOrphan({ ...old, public_id: "climento/disputes/d1/file" }, new Set(), cutoff)).toBe(true);
  });

  it("rejects invalid timestamps and assets exactly on the cutoff", () => {
    const old = { public_id: "climento/disputes/d1/file", type: "authenticated" };
    expect(isEligibleCloudinaryOrphan({ ...old, created_at: "not-a-date" }, new Set(), cutoff)).toBe(false);
    expect(isEligibleCloudinaryOrphan({ ...old, created_at: cutoff.toISOString() }, new Set(), cutoff)).toBe(false);
  });

  it("signs authenticated destroy parameters deterministically", () => {
    const signed = cloudinaryDestroyParams("climento/disputes/d1/file", 123, "secret");
    expect(signed.type).toBe("authenticated");
    expect(signed.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(signed).toEqual(cloudinaryDestroyParams("climento/disputes/d1/file", 123, "secret"));
    expect(signed.signature).not.toBe(cloudinaryDestroyParams("climento/disputes/d1/file", 124, "secret").signature);
  });
});
