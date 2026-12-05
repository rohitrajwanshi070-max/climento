import { describe, expect, it } from "vitest";
import { phoneVerificationCodeSchema } from "@/features/auth/phone-verification-schemas";

describe("phone verification code schema", () => {
  it("accepts exactly six digits", () => {
    expect(phoneVerificationCodeSchema.safeParse({ code: "123456" }).success).toBe(true);
  });
  it("rejects short, long and non-numeric codes", () => {
    for (const code of ["12345", "1234567", "12ab56", ""]) {
      expect(phoneVerificationCodeSchema.safeParse({ code }).success).toBe(false);
    }
  });
});
