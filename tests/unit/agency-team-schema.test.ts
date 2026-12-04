import { describe, expect, it } from "vitest";
import { acceptAgencyInvitationSchema, inviteAgencyMemberSchema, updateAgencyMemberSchema } from "@/features/agencies/team-schemas";

describe("agency invitation validation", () => {
  it("normalises invitation email and accepts supported team roles", () => {
    const result = inviteAgencyMemberSchema.safeParse({ email: "  TEAM@example.com ", role: "EDITOR" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("team@example.com");
  });

  it("rejects owner role and malformed email addresses", () => {
    expect(inviteAgencyMemberSchema.safeParse({ email: "team@example.com", role: "OWNER" }).success).toBe(false);
    expect(inviteAgencyMemberSchema.safeParse({ email: "not-an-email", role: "EDITOR" }).success).toBe(false);
  });

  it("accepts only a sufficiently long opaque invitation token", () => {
    expect(acceptAgencyInvitationSchema.safeParse({ token: "a".repeat(43) }).success).toBe(true);
    expect(acceptAgencyInvitationSchema.safeParse({ token: "short" }).success).toBe(false);
  });
});

describe("agency member access validation", () => {
  it("accepts a valid role, status and explicit permission list", () => {
    expect(updateAgencyMemberSchema.safeParse({
      memberId: "clh1234567890123456789012",
      role: "COORDINATOR",
      status: "ACTIVE",
      permissions: ["agency.bookings.view", "agency.projects.manage"],
    }).success).toBe(true);
  });

  it("rejects owner escalation and unknown permissions", () => {
    const base = { memberId: "clh1234567890123456789012", status: "ACTIVE", permissions: [] };
    expect(updateAgencyMemberSchema.safeParse({ ...base, role: "OWNER" }).success).toBe(false);
    expect(updateAgencyMemberSchema.safeParse({ ...base, role: "EDITOR", permissions: ["agency.root"] }).success).toBe(false);
  });
});
