import { describe, expect, it } from "vitest";
import { moderateCatalogueServiceSchema } from "@/features/providers/catalogue-moderation-schemas";

describe("catalogue service moderation validation", () => {
  it("accepts an approval without a rejection note", () => {
    expect(moderateCatalogueServiceSchema.safeParse({ serviceId: "service_1", decision: "APPROVE" }).success).toBe(true);
  });

  it("requires a meaningful reason when rejecting a listing", () => {
    expect(moderateCatalogueServiceSchema.safeParse({ serviceId: "service_1", decision: "REJECT", note: "spam" }).success).toBe(false);
    expect(moderateCatalogueServiceSchema.safeParse({ serviceId: "service_1", decision: "REJECT", note: "Missing package details" }).success).toBe(true);
  });

  it("rejects unsupported decisions and malformed identifiers", () => {
    expect(moderateCatalogueServiceSchema.safeParse({ serviceId: "", decision: "PUBLISH" }).success).toBe(false);
  });
});
