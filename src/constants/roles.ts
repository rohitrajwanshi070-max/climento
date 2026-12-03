export const ROLES = [
  "CUSTOMER",
  "PROVIDER",
  "AGENCY_OWNER",
  "AGENCY_MEMBER",
  "ADMIN",
  "SUPER_ADMIN",
] as const;

export type Role = (typeof ROLES)[number];

export const AGENCY_MEMBER_ROLES = [
  "OWNER",
  "MANAGER",
  "PHOTOGRAPHER",
  "VIDEOGRAPHER",
  "EDITOR",
  "COORDINATOR",
] as const;

export type AgencyMemberRole = (typeof AGENCY_MEMBER_ROLES)[number];

export const AGENCY_MEMBER_STATUSES = ["INVITED", "ACTIVE", "SUSPENDED"] as const;
export type AgencyMemberStatus = (typeof AGENCY_MEMBER_STATUSES)[number];
