import { describe, expect, it } from "vitest";
import {
  agencyMemberRegisterSchema,
  agencyRegisterSchema,
  changePasswordSchema,
  customerRegisterSchema,
  loginSchema,
  profileSchema,
  providerRegisterSchema,
  resetPasswordSchema,
} from "@/features/auth/schemas";

const base = {
  name: "Asha Verma",
  email: "  Asha@Example.COM ",
  password: "a-long-passphrase-42",
  confirmPassword: "a-long-passphrase-42",
  acceptTerms: "on",
};

describe("customer registration", () => {
  it("accepts a valid form, normalising email and phone", () => {
    const parsed = customerRegisterSchema.safeParse({ ...base, phone: "98765 43210" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("asha@example.com");
      expect(parsed.data.phone).toBe("+919876543210");
    }
  });

  it("treats an empty phone as not given", () => {
    const parsed = customerRegisterSchema.safeParse({ ...base, phone: "" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.phone).toBe(undefined);
  });

  it("reports each problem against its own field", () => {
    const parsed = customerRegisterSchema.safeParse({
      ...base,
      name: "A",
      email: "nope",
      password: "short",
      confirmPassword: "different",
      acceptTerms: undefined,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path[0]);
      for (const field of ["name", "email", "password", "acceptTerms"]) expect(fields).toContain(field);
    }
  });

  it("flags mismatched passwords on the confirmation field", () => {
    const parsed = customerRegisterSchema.safeParse({ ...base, confirmPassword: "a-long-passphrase-43" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues.map((i) => i.path[0])).toContain("confirmPassword");
  });
});

describe("professional and agency registration", () => {
  it("requires a phone number and a valid professional type", () => {
    const ok = providerRegisterSchema.safeParse({ ...base, displayName: "Asha Studio", type: "PHOTOGRAPHER", phone: "9876543210" });
    expect(ok.success).toBe(true);

    const noPhone = providerRegisterSchema.safeParse({ ...base, displayName: "Asha Studio", type: "PHOTOGRAPHER", phone: "" });
    expect(noPhone.success).toBe(false);

    const badType = providerRegisterSchema.safeParse({ ...base, displayName: "Asha Studio", type: "WIZARD", phone: "9876543210" });
    expect(badType.success).toBe(false);
  });

  it("accepts an agency with a name and phone", () => {
    const ok = agencyRegisterSchema.safeParse({ ...base, agencyName: "Lens Crew", phone: "+91 9876543210" });
    expect(ok.success).toBe(true);
    const bad = agencyRegisterSchema.safeParse({ ...base, agencyName: "", phone: "9876543210" });
    expect(bad.success).toBe(false);
  });
});

describe("login, reset and account forms", () => {
  it("login needs an email and some password", () => {
    expect(loginSchema.safeParse({ email: "a@example.com", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@example.com", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "bad", password: "x" }).success).toBe(false);
  });

  it("reset needs a real-looking token and a strong matching password", () => {
    const token = "t".repeat(43);
    expect(resetPasswordSchema.safeParse({ token, password: "a-long-passphrase-42", confirmPassword: "a-long-passphrase-42" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token: "short", password: "a-long-passphrase-42", confirmPassword: "a-long-passphrase-42" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token, password: "a-long-passphrase-42", confirmPassword: "nope" }).success).toBe(false);
  });

  it("a new password must differ from the current one", () => {
    const same = changePasswordSchema.safeParse({
      currentPassword: "a-long-passphrase-42",
      password: "a-long-passphrase-42",
      confirmPassword: "a-long-passphrase-42",
    });
    expect(same.success).toBe(false);
    const different = changePasswordSchema.safeParse({
      currentPassword: "a-long-passphrase-42",
      password: "another-passphrase-77",
      confirmPassword: "another-passphrase-77",
    });
    expect(different.success).toBe(true);
  });

  it("profile allows clearing the phone", () => {
    const parsed = profileSchema.safeParse({ name: "Asha Verma", phone: "" });
    expect(parsed.success).toBe(true);
  });
});


describe("agency team-member registration", () => {
  it("accepts a valid standalone team-member account", () => {
    const result = agencyMemberRegisterSchema.safeParse({
      name: "Riya Kumar",
      email: "RIYA@example.com",
      phone: "",
      password: "StrongPass123!",
      confirmPassword: "StrongPass123!",
      acceptTerms: "on",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("riya@example.com");
  });

  it("rejects mismatched passwords and missing terms acceptance", () => {
    const base = {
      name: "Riya Kumar",
      email: "riya@example.com",
      phone: "",
      password: "StrongPass123!",
      confirmPassword: "DifferentPass123!",
      acceptTerms: "on",
    };
    expect(agencyMemberRegisterSchema.safeParse(base).success).toBe(false);
    expect(agencyMemberRegisterSchema.safeParse({ ...base, confirmPassword: base.password, acceptTerms: "off" }).success).toBe(false);
  });
});
