import { describe, expect, it } from "vitest";
import { createCategorySchema, updateCategoryFlagsSchema } from "@/features/services/category-admin-schemas";

describe("admin category validation", () => {
  it("accepts categories in each supported catalogue group", () => {
    for (const group of ["PHOTOGRAPHY", "VIDEOGRAPHY", "ADDITIONAL"]) {
      expect(createCategorySchema.safeParse({ name: "Wildlife Photography", group }).success).toBe(true);
    }
  });

  it("rejects short names and unsupported groups", () => {
    expect(createCategorySchema.safeParse({ name: "A", group: "PHOTOGRAPHY" }).success).toBe(false);
    expect(createCategorySchema.safeParse({ name: "Live Streaming", group: "MUSIC" }).success).toBe(false);
  });

  it("accepts only visibility and featured flag updates", () => {
    expect(updateCategoryFlagsSchema.safeParse({ categoryId: "cat_1", field: "isActive", value: "false" }).success).toBe(true);
    expect(updateCategoryFlagsSchema.safeParse({ categoryId: "cat_1", field: "delete", value: "true" }).success).toBe(false);
  });
});
