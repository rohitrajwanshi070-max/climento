import { describe, expect, it } from "vitest";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";

describe("Cloudinary private evidence signatures", () => {
  it("produces a stable signature independent of parameter insertion order", () => {
    const first = signCloudinaryParams({ timestamp: 123, folder: "climento/disputes/abc", allowed_formats: "jpg,png" }, "test-secret");
    const second = signCloudinaryParams({ allowed_formats: "jpg,png", timestamp: 123, folder: "climento/disputes/abc" }, "test-secret");
    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{40}$/);
  });

  it("changes the signature when a signed value or secret changes", () => {
    const base = signCloudinaryParams({ timestamp: 123, public_id: "climento/disputes/abc/file" }, "secret-a");
    expect(base).not.toBe(signCloudinaryParams({ timestamp: 123, public_id: "climento/disputes/abc/other" }, "secret-a"));
    expect(base).not.toBe(signCloudinaryParams({ timestamp: 123, public_id: "climento/disputes/abc/file" }, "secret-b"));
  });
});
