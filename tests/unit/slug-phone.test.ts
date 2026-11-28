import { describe, expect, it } from "vitest";
import { slugify, slugifyOr } from "@/lib/slug";
import { normalizeIndianMobile } from "@/utils/phone";

describe("slugify", () => {
  it("makes clean URL slugs", () => {
    expect(slugify("Wedding Films")).toBe("wedding-films");
    expect(slugify("Pre-Wedding")).toBe("pre-wedding");
    expect(slugify("Food & Beverage")).toBe("food-and-beverage");
    expect(slugify("  Caf\u00e9   Shoots!! ")).toBe("cafe-shoots");
  });

  it("truncates without leaving a trailing dash", () => {
    expect(slugify("a".repeat(10) + " " + "b".repeat(10), 11)).toBe("aaaaaaaaaa");
  });

  it("falls back when nothing Latin remains", () => {
    expect(slugify("\u0935\u093f\u0935\u093e\u0939")).toBe("");
    expect(slugifyOr("\u0935\u093f\u0935\u093e\u0939", "listing")).toBe("listing");
  });
});

describe("normalizeIndianMobile", () => {
  it("accepts common formats", () => {
    for (const input of ["9876543210", "09876543210", "919876543210", "+91 98765-43210", "+91 (98765) 43210"]) {
      expect(normalizeIndianMobile(input)).toBe("+919876543210");
    }
  });

  it("rejects invalid numbers", () => {
    for (const input of ["", "12345", "5876543210", "98765432101", "+1 415 555 0100", "98765abcde"]) {
      expect(normalizeIndianMobile(input)).toBeNull();
    }
  });
});
