import { describe, expect, it } from "vitest";
import { portfolioSchema } from "@/features/providers/portfolio-schemas";

describe("professional portfolio validation", () => {
  it("accepts a valid portfolio project", () => {
    const parsed = portfolioSchema.safeParse({ title: "Aditi and Rahul Wedding", description: "A cinematic wedding story.", eventDate: "2026-11-20" });
    expect(parsed.success).toBe(true);
  });

  it("allows optional description and date to be empty", () => {
    const parsed = portfolioSchema.safeParse({ title: "Wedding Highlights", description: "", eventDate: "" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.description).toBeNull();
      expect(parsed.data.eventDate).toBeNull();
    }
  });

  it("rejects short titles, invalid dates and oversized descriptions", () => {
    expect(portfolioSchema.safeParse({ title: "No" }).success).toBe(false);
    expect(portfolioSchema.safeParse({ title: "Wedding Story", eventDate: "20-11-2026" }).success).toBe(false);
    expect(portfolioSchema.safeParse({ title: "Wedding Story", description: "x".repeat(2001) }).success).toBe(false);
  });
});
