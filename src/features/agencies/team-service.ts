import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/env";
import { hashToken } from "@/lib/auth/tokens";
import { sendEmail } from "@/lib/email/send";
import { agencyInvitationEmail } from "@/lib/email/templates";
import { DEFAULT_AGENCY_ROLE_PERMISSIONS, type AgencyPermission } from "@/lib/permissions";
import type { inviteAgencyMemberSchema, updateAgencyMemberSchema } from "./team-schemas";
import type { z } from "zod";

type InviteInput = z.infer<typeof inviteAgencyMemberSchema>;
type UpdateMemberInput = z.infer<typeof updateAgencyMemberSchema>;

export type TeamResult = { ok: true; message?: string; invitationUrl?: string } | { ok: false; error: string; field?: string };

export async function createAgencyInvitation(ownerId: string, input: InviteInput): Promise<TeamResult> {
  const agency = await prisma.agency.findFirst({ where: { ownerId, isActive: true }, select: { id: true, name: true } });
  if (!agency) return { ok: false, error: "Your active agency workspace could not be found." };

  const target = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, name: true, role: true, status: true, emailVerifiedAt: true, deletedAt: true },
  });
  if (target && (target.deletedAt || target.role !== "AGENCY_MEMBER")) {
    return { ok: false, field: "email", error: "This email is already registered with a different account type. Customer and professional roles are never changed by an invitation." };
  }
  if (target && target.status === "SUSPENDED") {
    return { ok: false, field: "email", error: "This account is suspended and cannot join an agency." };
  }
  const existing = target ? await prisma.agencyMember.findUnique({ where: { agencyId_userId: { agencyId: agency.id, userId: target.id } }, select: { status: true } }) : null;
  if (existing?.status === "ACTIVE") return { ok: false, field: "email", error: "This person is already an active member of your agency." };

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.agencyInvitation.updateMany({
        where: { agencyId: agency.id, email: input.email, status: "PENDING" },
        data: { status: "REVOKED" },
      });
      await tx.agencyInvitation.create({
        data: {
          agencyId: agency.id, email: input.email, role: input.role,
          permissions: [...DEFAULT_AGENCY_ROLE_PERMISSIONS[input.role]],
          tokenHash: hashToken(token), invitedById: ownerId, expiresAt,
        },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "AGENCY_UNAVAILABLE") {
      return { ok: false, error: "Your agency workspace is no longer active." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "An invitation is already being created. Please try again." };
    }
    throw error;
  }
  const invitationUrl = `${appUrl()}/agency/invitations/${token}`;
  const email = await sendEmail(agencyInvitationEmail({
    to: input.email,
    name: target?.name ?? "there",
    agencyName: agency.name,
    role: input.role,
    url: invitationUrl,
  }));
  return {
    ok: true,
    message: email.delivered
      ? `Invitation email sent to ${input.email}. The link expires in 7 days.`
      : `Invitation created for ${input.email}, but email delivery is unavailable. Copy and share the invitation link securely.`,
    invitationUrl,
  };
}

export async function updateAgencyMember(ownerId: string, input: UpdateMemberInput): Promise<TeamResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const agency = await tx.agency.findFirst({
        where: { ownerId, isActive: true },
        select: { id: true },
      });
      if (!agency) return { ok: false as const, error: "Your active agency workspace could not be found." };

      // Booking assignment and team-permission changes share this lock. The
      // permission update therefore cannot race with an assignment that has
      // already passed its membership check.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Agency" WHERE "id" = ${agency.id} FOR UPDATE`);
      const member = await tx.agencyMember.findFirst({
        where: { id: input.memberId, agencyId: agency.id },
        select: { id: true, role: true, userId: true },
      });
      if (!member || member.role === "OWNER" || member.userId === ownerId) {
        return { ok: false as const, error: "This team member cannot be changed." };
      }

      await tx.agencyMember.update({
        where: { id: member.id },
        data: { role: input.role, permissions: input.permissions as AgencyPermission[], status: input.status },
      });
      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[agency-team] member update failed", error);
    return { ok: false, error: "We couldn't update this team member. Refresh and try again." };
  }
}

export async function revokeAgencyInvitation(ownerId: string, invitationId: string): Promise<TeamResult> {
  const agency = await prisma.agency.findFirst({ where: { ownerId, isActive: true }, select: { id: true } });
  if (!agency) return { ok: false, error: "Your active agency workspace could not be found." };
  const changed = await prisma.agencyInvitation.updateMany({
    where: { id: invitationId, agencyId: agency.id, status: "PENDING" },
    data: { status: "REVOKED" },
  });
  return changed.count ? { ok: true } : { ok: false, error: "This invitation is no longer pending." };
}

export async function acceptAgencyInvitation(userId: string, token: string): Promise<TeamResult> {
  try {
    await prisma.$transaction(async (tx) => {
      // Serialize all agency invitation acceptance attempts for this account.
      // Re-read the account only after acquiring the row lock so a suspension,
      // role change or email-verification change cannot race with acceptance.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`);

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { email: true, role: true, status: true, emailVerifiedAt: true, deletedAt: true },
      });
      if (!user || user.deletedAt || user.status !== "ACTIVE" || !user.emailVerifiedAt || user.role !== "AGENCY_MEMBER") {
        throw new Error("INVITED_ACCOUNT_NOT_ELIGIBLE");
      }

      const invitation = await tx.agencyInvitation.findUnique({
        where: { tokenHash: hashToken(token) },
        select: { id: true, agencyId: true, email: true, role: true, permissions: true, status: true, expiresAt: true },
      });
      const now = new Date();
      if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt.getTime() <= now.getTime()) {
        throw new Error("INVITATION_INVALID_OR_EXPIRED");
      }
      if (user.email !== invitation.email) throw new Error("INVITATION_EMAIL_MISMATCH");

      // The agency may have been disabled after the invitation page was rendered.
      const agency = await tx.agency.findUnique({
        where: { id: invitation.agencyId },
        select: { isActive: true },
      });
      if (!agency?.isActive) throw new Error("INVITATION_AGENCY_UNAVAILABLE");

      const activeMembership = await tx.agencyMember.findFirst({
        where: { userId, status: "ACTIVE" },
        select: { id: true, agencyId: true },
      });
      if (activeMembership && activeMembership.agencyId !== invitation.agencyId) {
        throw new Error("ACCOUNT_ALREADY_LINKED_TO_ANOTHER_AGENCY");
      }
      if (activeMembership?.agencyId === invitation.agencyId) {
        throw new Error("ALREADY_ACTIVE_IN_THIS_AGENCY");
      }

      // Claim the invitation atomically. Concurrent attempts with different
      // users cannot both consume the same one-time token.
      const claimed = await tx.agencyInvitation.updateMany({
        where: { id: invitation.id, status: "PENDING", expiresAt: { gt: now } },
        data: { status: "ACCEPTED", acceptedAt: now },
      });
      if (claimed.count !== 1) throw new Error("INVITATION_ALREADY_CLAIMED");

      await tx.agencyMember.upsert({
        where: { agencyId_userId: { agencyId: invitation.agencyId, userId } },
        create: {
          agencyId: invitation.agencyId, userId, role: invitation.role,
          permissions: invitation.permissions, status: "ACTIVE", joinedAt: now,
        },
        update: {
          role: invitation.role, permissions: invitation.permissions, status: "ACTIVE", joinedAt: now,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    return { ok: true };
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_ALREADY_CLAIMED") {
      return { ok: false, error: "This invitation has already been used." };
    }
    if (error instanceof Error && error.message === "INVITATION_INVALID_OR_EXPIRED") {
      return { ok: false, error: "This invitation is invalid, expired or has already been used." };
    }
    if (error instanceof Error && error.message === "INVITATION_EMAIL_MISMATCH") {
      return { ok: false, error: "Sign in with the email address this invitation was sent to." };
    }
    if (error instanceof Error && error.message === "INVITED_ACCOUNT_NOT_ELIGIBLE") {
      return { ok: false, error: "Sign in with the verified, active agency team-member account invited at this email address." };
    }
    if (error instanceof Error && error.message === "INVITATION_AGENCY_UNAVAILABLE") {
      return { ok: false, error: "This agency workspace is no longer available. Contact the agency owner." };
    }
    if (error instanceof Error && error.message === "ACCOUNT_ALREADY_LINKED_TO_ANOTHER_AGENCY") {
      return { ok: false, error: "This account is already an active member of another agency. Contact Climento support if you need to change agencies." };
    }
    if (error instanceof Error && error.message === "ALREADY_ACTIVE_IN_THIS_AGENCY") {
      return { ok: false, error: "You are already an active member of this agency." };
    }
    console.error("[agency-team] invitation acceptance transaction failed", error);
    return { ok: false, error: "We couldn't accept this invitation right now. Refresh and try again." };
  }
}

export async function getAgencyInvitationDetails(token: string) {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const invitation = await prisma.agencyInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { email: true, role: true, status: true, expiresAt: true, agency: { select: { name: true, isActive: true } } },
  });
  if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt.getTime() <= Date.now() || !invitation.agency.isActive) return null;
  const existingAccount = await prisma.user.findUnique({ where: { email: invitation.email }, select: { id: true, role: true, deletedAt: true } });
  return { email: invitation.email, role: invitation.role, agencyName: invitation.agency.name, expiresAt: invitation.expiresAt, accountExists: Boolean(existingAccount && !existingAccount.deletedAt && existingAccount.role === "AGENCY_MEMBER") };
}
