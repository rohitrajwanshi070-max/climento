import { describe, expect, it } from "vitest";
import { providerProfileSchema } from "@/features/providers/schemas";

const validProfile = {
  displayName: "Lens Studio",
  headline: "Wedding photographer and filmmaker",
  bio: "We capture weddings and family celebrations.",
  experienceYears: "5",
  websiteUrl: "https://lens.example",
  contactPhone: "9876543210",
};

describe("professional profile validation", () => {
  it("accepts valid profile details and normalises the public phone number", () => {
    const result = providerProfileSchema.safeParse(validProfile);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.experienceYears).toBe(5);
      expect(result.data.contactPhone).toBe("+919876543210");
    }
  });

  it("allows optional profile fields to be cleared", () => {
    const result = providerProfileSchema.safeParse({
      ...validProfile,
      headline: "",
      bio: "",
      websiteUrl: "",
      contactPhone: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.headline).toBeNull();
      expect(result.data.bio).toBeNull();
      expect(result.data.websiteUrl).toBeNull();
      expect(result.data.contactPhone).toBeNull();
    }
  });

  it("rejects invalid names, phone numbers, URLs and experience values", () => {
    expect(providerProfileSchema.safeParse({ ...validProfile, displayName: "X" }).success).toBe(false);
    expect(providerProfileSchema.safeParse({ ...validProfile, contactPhone: "123" }).success).toBe(false);
    expect(providerProfileSchema.safeParse({ ...validProfile, websiteUrl: "not-a-url" }).success).toBe(false);
    expect(providerProfileSchema.safeParse({ ...validProfile, experienceYears: "61" }).success).toBe(false);
    expect(providerProfileSchema.safeParse({ ...validProfile, experienceYears: "-1" }).success).toBe(false);
  });

  it("enforces the bio and headline length limits", () => {
    expect(providerProfileSchema.safeParse({ ...validProfile, headline: "x".repeat(121) }).success).toBe(false);
    expect(providerProfileSchema.safeParse({ ...validProfile, bio: "x".repeat(2001) }).success).toBe(false);
  });
});
