import { describe, expect, it } from "vitest";
import { packageAddOnSchema, providerPackageSchema, providerServiceSchema } from "@/features/providers/service-catalog-schemas";

describe("professional service validation", () => {
  it("accepts a valid service listing and trims comma-separated tags later in the service layer", () => {
    const parsed = providerServiceSchema.safeParse({
      categoryId: "category-123",
      title: "Wedding Photography",
      summary: "Candid and traditional wedding photography.",
      description: "Full wedding day coverage.",
      tags: "wedding, candid, photography",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects missing categories, short summaries and oversized descriptions", () => {
    expect(providerServiceSchema.safeParse({ title: "Wedding", summary: "Short" }).success).toBe(false);
    expect(providerServiceSchema.safeParse({
      categoryId: "category-123",
      title: "Wedding Photography",
      summary: "This summary is long enough.",
      description: "x".repeat(4001),
    }).success).toBe(false);
  });
});

describe("professional package validation", () => {
  const validPackage = {
    serviceId: "service-123",
    tier: "BASIC",
    name: "Classic Wedding",
    price: "25000",
    durationHours: "8",
    deliveryDays: "30",
    photographers: "1",
    videographers: "1",
    editedPhotos: "300",
    videosDelivered: "1",
    albums: "1",
    inclusions: "Candid photography\\nOnline gallery",
  };

  it("accepts a valid package with INR pricing and deliverables", () => {
    expect(providerPackageSchema.safeParse(validPackage).success).toBe(true);
  });

  it("rejects invalid prices, negative quantities and invalid package tiers", () => {
    expect(providerPackageSchema.safeParse({ ...validPackage, price: "25,000" }).success).toBe(false);
    expect(providerPackageSchema.safeParse({ ...validPackage, price: "0" }).success).toBe(false);
    expect(providerPackageSchema.safeParse({ ...validPackage, photographers: "-1" }).success).toBe(false);
    expect(providerPackageSchema.safeParse({ ...validPackage, tier: "GOLD" }).success).toBe(false);
  });
});

describe("package add-on validation", () => {
  it("accepts a valid optional extra", () => {
    expect(packageAddOnSchema.safeParse({ packageId: "package-123", name: "Drone coverage", price: "5000", description: "Aerial footage" }).success).toBe(true);
  });

  it("rejects zero or malformed add-on prices", () => {
    expect(packageAddOnSchema.safeParse({ packageId: "package-123", name: "Drone", price: "free" }).success).toBe(false);
    expect(packageAddOnSchema.safeParse({ packageId: "package-123", name: "Drone", price: "0" }).success).toBe(false);
  });
});
