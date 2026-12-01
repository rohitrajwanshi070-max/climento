import { z } from "zod";
import { AGENCY_MEMBER_ROLES } from "@/constants/roles";
import { AGENCY_PERMISSIONS } from "@/lib/permissions";

export const inviteAgencyMemberSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  role: z.enum(AGENCY_MEMBER_ROLES.filter((role) => role !== "OWNER") as [Exclude<(typeof AGENCY_MEMBER_ROLES)[number], "OWNER">, ...Exclude<(typeof AGENCY_MEMBER_ROLES)[number], "OWNER">[]]),
});

export const updateAgencyMemberSchema = z.object({
  memberId: z.string().cuid(),
  role: z.enum(AGENCY_MEMBER_ROLES.filter((role) => role !== "OWNER") as [Exclude<(typeof AGENCY_MEMBER_ROLES)[number], "OWNER">, ...Exclude<(typeof AGENCY_MEMBER_ROLES)[number], "OWNER">[]]),
  permissions: z.array(z.enum(AGENCY_PERMISSIONS)).max(AGENCY_PERMISSIONS.length),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export const revokeAgencyInvitationSchema = z.object({ invitationId: z.string().cuid() });
export const acceptAgencyInvitationSchema = z.object({ token: z.string().min(32).max(256) });
