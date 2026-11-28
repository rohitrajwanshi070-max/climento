import { describe, expect, it } from "vitest";
import {
  emailSchema,
  indianMobileSchema,
  paginationSchema,
  passwordSchema,
  pinCodeSchema,
  rupeesSchema,
} from "@/lib/validations/common";

describe("common validation schemas", () => {
  it("normalises email", () => {
    expect(emailSchema.parse("  Rohit@Example.COM ")).toBe("rohit@example.com");
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
  });

  it("normalises Indian mobile numbers", () => {
    expect(indianMobileSchema.parse("98765 43210")).toBe("+919876543210");
    expect(indianMobileSchema.safeParse("12345").success).toBe(false);
  });

  it("validates PIN codes", () => {
    expect(pinCodeSchema.safeParse("800001").success).toBe(true);
    expect(pinCodeSchema.safeParse("012345").success).toBe(false);
    expect(pinCodeSchema.safeParse("80001").success).toBe(false);
  });

  it("enforces the password policy", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("a-long-passphrase-42").success).toBe(true);
  });

  it("keeps money as a string with at most two decimals", () => {
    expect(rupeesSchema.safeParse("25000.50").success).toBe(true);
    expect(rupeesSchema.safeParse("25000.505").success).toBe(false);
    expect(rupeesSchema.safeParse("-1").success).toBe(false);
  });

  it("applies pagination defaults and caps the page size", () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 12 });
    expect(paginationSchema.safeParse({ pageSize: "500" }).success).toBe(false);
  });
});
