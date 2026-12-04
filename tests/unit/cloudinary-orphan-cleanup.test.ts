import { describe, expect, it } from "vitest";
import { cloudinaryDestroyParams, isEligibleCloudinaryOrphan } from "@/lib/cloudinary-orphan-cleanup";

const cutoff = new Date("2026-12-03T00:00:00.000Z");

describe("Cloudinary dispute orphan cleanup policy", () => {
  it("accepts only old authenticated Climento dispute assets without a DB reference", () => {
    expect(isEligibleCloudinaryOrphan({ public_id: "climento/disputes/d1/file", type: "authenticated", created_at: "2026-12-01T00:00:00Z" }, new Set(), cutoff)).toBe(true);
  });

  it("retains recent, referenced, non-private and out-of-scope assets", () => {
    const old = { public_id: "climento/disputes/d1/file", type: "authenticated", created_at: "2026-12-01T00:00:00Z" };
    expect(isEligibleCloudinaryOrphan({ ...old, created_at: "2026-12-02T23:59:59Z" }, new Set(), cutoff)).toBe(false);
    expect(isEligibleCloudinaryOrphan(old, new Set([old.public_id]), cutoff)).toBe(false);
    expect(isEligibleCloudinaryOrphan({ ...old, type: "upload" }, new Set(), cutoff)).toBe(false);
    expect(isEligibleCloudinaryOrphan({ ...old, public_id: "other/folder/file" }, new Set(), cutoff)).toBe(false);
  });

  it("signs authenticated destroy parameters deterministically", () => {
    const signed = cloudinaryDestroyParams("climento/disputes/d1/file", 123, "secret");
    expect(signed.type).toBe("authenticated");
    expect(signed.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(signed).toEqual(cloudinaryDestroyParams("climento/disputes/d1/file", 123, "secret"));
    expect(signed.signature).not.toBe(cloudinaryDestroyParams("climento/disputes/d1/file", 124, "secret").signature);
  });
});
