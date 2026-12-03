import { describe, expect, it } from "vitest";
import { ROLES } from "@/constants/roles";
import {
  agencyMemberCan,
  can,
  dashboardPathFor,
  DEFAULT_AGENCY_ROLE_PERMISSIONS,
  isStaff,
  type AgencyMembershipLike,
} from "@/lib/permissions";

describe("role permissions", () => {
  it("lets customers book and review but not manage listings or admin", () => {
    expect(can("CUSTOMER", "booking:create")).toBe(true);
    expect(can("CUSTOMER", "review:create")).toBe(true);
    expect(can("CUSTOMER", "listing:manage_own")).toBe(false);
    expect(can("CUSTOMER", "admin:access")).toBe(false);
  });

  it("lets providers respond to bookings but not create them as customers", () => {
    expect(can("PROVIDER", "booking:respond")).toBe(true);
    expect(can("PROVIDER", "booking:create")).toBe(false);
    expect(can("PROVIDER", "agency:manage")).toBe(false);
  });

  it("limits agency members until the agency grants permissions", () => {
    expect(can("AGENCY_OWNER", "agency:manage")).toBe(true);
    expect(can("AGENCY_MEMBER", "agency:manage")).toBe(false);
    expect(can("AGENCY_MEMBER", "listing:manage_own")).toBe(false);
  });

  it("keeps platform settings and commission for super admins only", () => {
    expect(can("ADMIN", "admin:users")).toBe(true);
    expect(can("ADMIN", "admin:commission")).toBe(false);
    expect(can("ADMIN", "admin:settings")).toBe(false);
    expect(can("SUPER_ADMIN", "admin:commission")).toBe(true);
    expect(can("SUPER_ADMIN", "admin:manage_admins")).toBe(true);
  });

  it("identifies staff and routes every role to a dashboard", () => {
    expect(isStaff("ADMIN")).toBe(true);
    expect(isStaff("PROVIDER")).toBe(false);
    for (const role of ROLES) expect(dashboardPathFor(role).startsWith("/")).toBe(true);
  });
});

describe("agency tenant isolation", () => {
  const manager: AgencyMembershipLike = {
    agencyId: "agency_a",
    status: "ACTIVE",
    role: "MANAGER",
    permissions: [...DEFAULT_AGENCY_ROLE_PERMISSIONS.MANAGER],
  };

  it("allows a permitted member inside their own agency", () => {
    expect(agencyMemberCan(manager, "agency_a", "agency.bookings.assign")).toBe(true);
  });

  it("blocks the same member from another agency's resources", () => {
    expect(agencyMemberCan(manager, "agency_b", "agency.bookings.assign")).toBe(false);
  });

  it("blocks permissions the member was not granted", () => {
    expect(agencyMemberCan(manager, "agency_a", "agency.team.manage")).toBe(false);
    expect(agencyMemberCan(manager, "agency_a", "agency.earnings.view")).toBe(false);
  });

  it("blocks invited and suspended members", () => {
    expect(agencyMemberCan({ ...manager, status: "INVITED" }, "agency_a", "agency.bookings.view")).toBe(false);
    expect(agencyMemberCan({ ...manager, status: "SUSPENDED" }, "agency_a", "agency.bookings.view")).toBe(false);
  });

  it("gives an active owner every permission in their own agency only", () => {
    const owner: AgencyMembershipLike = { agencyId: "agency_a", status: "ACTIVE", role: "OWNER", permissions: [] };
    expect(agencyMemberCan(owner, "agency_a", "agency.earnings.view")).toBe(true);
    expect(agencyMemberCan(owner, "agency_b", "agency.earnings.view")).toBe(false);
  });

  it("denies when there is no membership", () => {
    expect(agencyMemberCan(null, "agency_a", "agency.bookings.view")).toBe(false);
    expect(agencyMemberCan(undefined, "agency_a", "agency.bookings.view")).toBe(false);
  });
});


describe("privileged permission boundaries", () => {
  it("keeps every super-admin-only permission unavailable to ordinary admins", () => {
    for (const permission of ["admin:settings", "admin:commission", "admin:subscriptions", "admin:manage_admins"] as const) {
      expect(can("ADMIN", permission)).toBe(false);
      expect(can("SUPER_ADMIN", permission)).toBe(true);
    }
  });

  it("does not grant staff access to customers or marketplace providers", () => {
    for (const role of ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"] as const) {
      expect(can(role, "admin:access")).toBe(false);
      expect(can(role, "admin:payments")).toBe(false);
      expect(can(role, "admin:disputes")).toBe(false);
    }
  });

  it("keeps the agency role defaults least-privilege", () => {
    expect(DEFAULT_AGENCY_ROLE_PERMISSIONS.PHOTOGRAPHER).not.toContain("agency.bookings.assign");
    expect(DEFAULT_AGENCY_ROLE_PERMISSIONS.VIDEOGRAPHER).not.toContain("agency.bookings.assign");
    expect(DEFAULT_AGENCY_ROLE_PERMISSIONS.EDITOR).not.toContain("agency.bookings.assign");
    expect(DEFAULT_AGENCY_ROLE_PERMISSIONS.COORDINATOR).toContain("agency.bookings.assign");
  });
});
