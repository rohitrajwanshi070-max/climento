import type { AgencyMemberRole, AgencyMemberStatus, Role } from "@/constants/roles";

/* ------------------------------------------------------------------ */
/* Platform-level permissions (by account role)                        */
/* ------------------------------------------------------------------ */

export const PERMISSIONS = [
  // customer
  "booking:create",
  "booking:read_own",
  "booking:cancel_own",
  "review:create",
  "favourite:manage",
  // professional (provider or agency)
  "listing:manage_own",
  "portfolio:manage_own",
  "availability:manage_own",
  "booking:respond",
  "earnings:read_own",
  "review:reply",
  // agency
  "agency:manage",
  // everyone signed in
  "message:send",
  "ticket:create",
  "profile:manage_own",
  // staff
  "admin:access",
  "admin:users",
  "admin:verification",
  "admin:catalogue",
  "admin:bookings",
  "admin:payments",
  "admin:refunds",
  "admin:disputes",
  "admin:reviews",
  "admin:support",
  "admin:promotions",
  "admin:cms",
  "admin:reports",
  "admin:audit_read",
  // super admin only
  "admin:settings",
  "admin:commission",
  "admin:subscriptions",
  "admin:manage_admins",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const EVERYONE: readonly Permission[] = ["message:send", "ticket:create", "profile:manage_own"];

const PROFESSIONAL: readonly Permission[] = [
  "listing:manage_own",
  "portfolio:manage_own",
  "availability:manage_own",
  "booking:respond",
  "earnings:read_own",
  "review:reply",
];

const STAFF: readonly Permission[] = [
  "admin:access",
  "admin:users",
  "admin:verification",
  "admin:catalogue",
  "admin:bookings",
  "admin:payments",
  "admin:refunds",
  "admin:disputes",
  "admin:reviews",
  "admin:support",
  "admin:promotions",
  "admin:cms",
  "admin:reports",
  "admin:audit_read",
];

const SUPER_ONLY: readonly Permission[] = [
  "admin:settings",
  "admin:commission",
  "admin:subscriptions",
  "admin:manage_admins",
];

export const ROLE_PERMISSIONS: Readonly<Record<Role, ReadonlySet<Permission>>> = {
  CUSTOMER: new Set<Permission>([
    ...EVERYONE,
    "booking:create",
    "booking:read_own",
    "booking:cancel_own",
    "review:create",
    "favourite:manage",
  ]),
  PROVIDER: new Set<Permission>([...EVERYONE, ...PROFESSIONAL]),
  // What an individual agency member may do is further limited by AgencyMember.permissions below.
  AGENCY_OWNER: new Set<Permission>([...EVERYONE, ...PROFESSIONAL, "agency:manage"]),
  AGENCY_MEMBER: new Set<Permission>([...EVERYONE]),
  ADMIN: new Set<Permission>([...EVERYONE, ...STAFF]),
  SUPER_ADMIN: new Set<Permission>([...EVERYONE, ...STAFF, ...SUPER_ONLY]),
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function isStaff(role: Role): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function isAgencyRole(role: Role): boolean {
  return role === "AGENCY_OWNER" || role === "AGENCY_MEMBER";
}

/** Where each role lands after signing in. */
export function dashboardPathFor(role: Role): string {
  switch (role) {
    case "CUSTOMER":
      return "/customer";
    case "PROVIDER":
      return "/provider";
    case "AGENCY_OWNER":
    case "AGENCY_MEMBER":
      return "/agency";
    case "ADMIN":
    case "SUPER_ADMIN":
      return "/admin";
  }
}

/* ------------------------------------------------------------------ */
/* Agency (tenant) permissions                                         */
/* ------------------------------------------------------------------ */

export const AGENCY_PERMISSIONS = [
  "agency.profile.edit",
  "agency.team.manage",
  "agency.services.manage",
  "agency.portfolio.manage",
  "agency.bookings.view",
  "agency.bookings.assign",
  "agency.projects.manage",
  "agency.earnings.view",
  "agency.analytics.view",
] as const;

export type AgencyPermission = (typeof AGENCY_PERMISSIONS)[number];

/** Starting permissions for each team role. The agency owner can adjust them per member. */
export const DEFAULT_AGENCY_ROLE_PERMISSIONS: Readonly<Record<AgencyMemberRole, readonly AgencyPermission[]>> = {
  OWNER: AGENCY_PERMISSIONS,
  MANAGER: [
    "agency.profile.edit",
    "agency.services.manage",
    "agency.portfolio.manage",
    "agency.bookings.view",
    "agency.bookings.assign",
    "agency.projects.manage",
    "agency.analytics.view",
  ],
  COORDINATOR: ["agency.bookings.view", "agency.bookings.assign", "agency.projects.manage"],
  PHOTOGRAPHER: ["agency.bookings.view", "agency.portfolio.manage"],
  VIDEOGRAPHER: ["agency.bookings.view", "agency.portfolio.manage"],
  EDITOR: ["agency.bookings.view", "agency.projects.manage"],
};

export interface AgencyMembershipLike {
  agencyId: string;
  status: AgencyMemberStatus;
  role: AgencyMemberRole;
  permissions: readonly string[];
}

/**
 * Tenant isolation check. A member may act on an agency resource only if:
 *  1. the resource belongs to the same agency as their membership,
 *  2. the membership is ACTIVE (invited or suspended members have no access), and
 *  3. the permission is granted (owners hold every permission; others need it listed).
 */
export function agencyMemberCan(
  membership: AgencyMembershipLike | null | undefined,
  resourceAgencyId: string,
  permission: AgencyPermission,
): boolean {
  if (!membership) return false;
  if (membership.agencyId !== resourceAgencyId) return false;
  if (membership.status !== "ACTIVE") return false;
  if (membership.role === "OWNER") return true;
  return membership.permissions.includes(permission);
}
