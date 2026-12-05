import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { ProviderTypeKey } from "@/constants/providers";
import type { Role } from "@/constants/roles";
import { hashPassword, needsRehash, verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import { revokeAllSessions } from "@/lib/auth/session";
import { generateToken, hashToken } from "@/lib/auth/tokens";
import { sendEmail } from "@/lib/email/send";
import { passwordResetEmail, verificationEmail } from "@/lib/email/templates";
import { appUrl } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { slugifyOr } from "@/lib/slug";

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;

export interface Failure {
  ok: false;
  error: string;
  /** Form field the message belongs to, when there is one. */
  field?: string;
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function describeConflict(error: unknown): Failure | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return null;
  const target = String(error.meta?.target ?? "");
  if (target.includes("email")) {
    return { ok: false, field: "email", error: "An account with this email already exists. Log in instead." };
  }
  if (target.includes("phone")) {
    return { ok: false, field: "phone", error: "This phone number is already linked to another account." };
  }
  return { ok: false, error: "Something clashed while creating your account. Please try again." };
}

async function uniqueSlug(isTaken: (slug: string) => Promise<unknown>, base: string, fallback: string): Promise<string> {
  const root = slugifyOr(base, fallback).slice(0, 60);
  let candidate = root;
  for (let attempt = 0; attempt < 6; attempt++) {
    if (!(await isTaken(candidate))) return candidate;
    candidate = `${root}-${randomBytes(2).toString("hex")}`;
  }
  return `${root}-${randomBytes(4).toString("hex")}`;
}

/** Creates a fresh one-time token, replacing any unused token of the same kind, and returns the plain token. */
async function issueToken(userId: string, type: "EMAIL_VERIFICATION" | "PASSWORD_RESET", ttlMs: number): Promise<string> {
  const token = generateToken();
  await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId, type, usedAt: null } }),
    prisma.authToken.create({
      data: { userId, type, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) },
    }),
  ]);
  return token;
}

async function sendVerificationEmail(user: { id: string; email: string; name: string }): Promise<boolean> {
  try {
    const token = await issueToken(user.id, "EMAIL_VERIFICATION", VERIFY_TTL_MS);
    const url = `${appUrl()}/verify-email?token=${encodeURIComponent(token)}`;
    const result = await sendEmail(verificationEmail({ to: user.email, name: user.name, url }));
    return result.delivered;
  } catch (error) {
    console.error("[auth] could not send the verification email", error);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Registration                                                        */
/* ------------------------------------------------------------------ */

interface RegistrationBase {
  name: string;
  email: string;
  phone?: string | undefined;
  password: string;
}

export type RegisterResult = { ok: true; userId: string; emailSent: boolean } | Failure;

async function registerAccount(
  base: RegistrationBase,
  role: Role,
  createProfile: (tx: Prisma.TransactionClient, userId: string) => Promise<void>,
): Promise<RegisterResult> {
  const passwordHash = await hashPassword(base.password);
  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: base.email,
          name: base.name,
          phone: base.phone ?? null,
          passwordHash,
          role,
          status: "PENDING_VERIFICATION",
        },
        select: { id: true, email: true, name: true },
      });
      await createProfile(tx, created.id);
      return created;
    });
    const emailSent = await sendVerificationEmail(user);
    return { ok: true, userId: user.id, emailSent };
  } catch (error) {
    const conflict = describeConflict(error);
    if (conflict) return conflict;
    throw error;
  }
}

export function registerCustomer(input: RegistrationBase): Promise<RegisterResult> {
  return registerAccount(input, "CUSTOMER", async (tx, userId) => {
    await tx.customer.create({ data: { userId } });
  });
}

export function registerProvider(
  input: RegistrationBase & { displayName: string; type: ProviderTypeKey },
): Promise<RegisterResult> {
  return registerAccount(input, "PROVIDER", async (tx, userId) => {
    const slug = await uniqueSlug(
      (candidate) => tx.provider.findUnique({ where: { slug: candidate }, select: { id: true } }),
      input.displayName,
      "professional",
    );
    await tx.provider.create({ data: { userId, displayName: input.displayName, slug, type: input.type } });
  });
}

/** Registers a standalone agency team-member account. An owner must still issue an invitation before the account gains access to an agency workspace. */
export function registerAgencyMember(input: RegistrationBase): Promise<RegisterResult> {
  return registerAccount(input, "AGENCY_MEMBER", async () => {
    // Membership is intentionally created only after an owner issues and the user accepts an invitation.
  });
}


/** Creates a team-member account only when a live, email-bound agency invitation exists. */
export async function registerInvitedAgencyMember(input: RegistrationBase, token: string): Promise<RegisterResult> {
  const passwordHash = await hashPassword(input.password);
  const verificationToken = generateToken();
  try {
    const user = await prisma.$transaction(async (tx) => {
      const invitation = await tx.agencyInvitation.findUnique({
        where: { tokenHash: hashToken(token) },
        select: { email: true, status: true, expiresAt: true },
      });
      if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt.getTime() <= Date.now()) {
        throw new Error("INVITATION_INVALID_OR_EXPIRED");
      }
      if (input.email !== invitation.email) throw new Error("INVITATION_EMAIL_MISMATCH");
      const created = await tx.user.create({
        data: { email: invitation.email, name: input.name, phone: input.phone ?? null, passwordHash, role: "AGENCY_MEMBER", status: "PENDING_VERIFICATION" },
        select: { id: true, email: true, name: true },
      });
      await tx.authToken.create({
        data: { userId: created.id, type: "EMAIL_VERIFICATION", tokenHash: hashToken(verificationToken), expiresAt: new Date(Date.now() + VERIFY_TTL_MS) },
      });
      return created;
    });
    const url = `${appUrl()}/verify-email?token=${encodeURIComponent(verificationToken)}`;
    const emailSent = (await sendEmail(verificationEmail({ to: user.email, name: user.name, url }))).delivered;
    return { ok: true, userId: user.id, emailSent };
  } catch (error) {
    if (error instanceof Error && (error.message === "INVITATION_INVALID_OR_EXPIRED" || error.message === "INVITATION_EMAIL_MISMATCH")) {
      return { ok: false, field: "email", error: error.message === "INVITATION_EMAIL_MISMATCH" ? "Use the exact email address this invitation was sent to." : "This invitation is invalid, expired or has been revoked." };
    }
    const conflict = describeConflict(error);
    if (conflict) return conflict;
    throw error;
  }
}

export function registerAgency(input: RegistrationBase & { agencyName: string }): Promise<RegisterResult> {
  return registerAccount(input, "AGENCY_OWNER", async (tx, userId) => {
    const slug = await uniqueSlug(
      (candidate) => tx.agency.findUnique({ where: { slug: candidate }, select: { id: true } }),
      input.agencyName,
      "agency",
    );
    const agency = await tx.agency.create({
      data: { ownerId: userId, name: input.agencyName, slug },
      select: { id: true },
    });
    await tx.agencyMember.create({
      data: { agencyId: agency.id, userId, role: "OWNER", status: "ACTIVE", joinedAt: new Date() },
    });
  });
}

/* ------------------------------------------------------------------ */
/* Sign-in                                                             */
/* ------------------------------------------------------------------ */

export type AuthenticateResult =
  | { ok: true; user: { id: string; role: Role } }
  | { ok: false; reason: "invalid" | "locked" | "disabled" };

export async function authenticate(email: string, password: string): Promise<AuthenticateResult> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, status: true, passwordHash: true, lockedUntil: true, deletedAt: true },
  });

  if (!user || !user.passwordHash) {
    await verifyAgainstDummy(password); // same response time whether or not the email exists
    return { ok: false, reason: "invalid" };
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) return { ok: false, reason: "locked" };

  if (!(await verifyPassword(password, user.passwordHash))) {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });
    if (updated.failedLoginCount >= MAX_FAILED_LOGINS) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) },
      });
    }
    return { ok: false, reason: "invalid" };
  }

  if (user.deletedAt || user.status === "SUSPENDED" || user.status === "DELETED") {
    return { ok: false, reason: "disabled" };
  }

  const upgradedHash = needsRehash(user.passwordHash) ? await hashPassword(password) : null;
  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      ...(upgradedHash ? { passwordHash: upgradedHash } : {}),
    },
  });
  return { ok: true, user: { id: user.id, role: user.role } };
}

/* ------------------------------------------------------------------ */
/* Email verification                                                  */
/* ------------------------------------------------------------------ */

class TokenAlreadyUsed extends Error {}

const INVALID_LINK = "This link is invalid or has expired. Request a new one.";

async function findUsableToken(token: string, type: "EMAIL_VERIFICATION" | "PASSWORD_RESET") {
  const record = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.type !== type || record.usedAt || record.expiresAt.getTime() <= Date.now()) return null;
  return record;
}

export async function verifyEmail(token: string): Promise<{ ok: true } | Failure> {
  const record = await findUsableToken(token, "EMAIL_VERIFICATION");
  if (!record) return { ok: false, error: INVALID_LINK };
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.authToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
      if (claimed.count !== 1) throw new TokenAlreadyUsed();
      await tx.user.updateMany({ where: { id: record.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
      await tx.user.updateMany({ where: { id: record.userId, status: "PENDING_VERIFICATION" }, data: { status: "ACTIVE" } });
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof TokenAlreadyUsed) return { ok: false, error: INVALID_LINK };
    throw error;
  }
}

export async function resendVerification(userId: string): Promise<{ ok: true; emailSent: boolean } | Failure> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, emailVerifiedAt: true },
  });
  if (!user) return { ok: false, error: "We could not find your account." };
  if (user.emailVerifiedAt) return { ok: false, error: "Your email is already verified." };
  return { ok: true, emailSent: await sendVerificationEmail(user) };
}

/* ------------------------------------------------------------------ */
/* Password reset                                                      */
/* ------------------------------------------------------------------ */

/** Silent when the email is unknown, so the form cannot be used to find out who has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, status: true, deletedAt: true },
  });
  if (!user || user.deletedAt || user.status === "SUSPENDED" || user.status === "DELETED") return;
  try {
    const token = await issueToken(user.id, "PASSWORD_RESET", RESET_TTL_MS);
    const url = `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`;
    await sendEmail(passwordResetEmail({ to: user.email, name: user.name, url }));
  } catch (error) {
    console.error("[auth] could not send the password reset email", error);
  }
}

export async function resetPassword(token: string, newPassword: string): Promise<{ ok: true } | Failure> {
  const record = await findUsableToken(token, "PASSWORD_RESET");
  if (!record) return { ok: false, error: INVALID_LINK };
  const passwordHash = await hashPassword(newPassword);
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.authToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
      if (claimed.count !== 1) throw new TokenAlreadyUsed();
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
      });
      // Receiving the reset email also proves the person owns the address.
      await tx.user.updateMany({ where: { id: record.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
      await tx.user.updateMany({ where: { id: record.userId, status: "PENDING_VERIFICATION" }, data: { status: "ACTIVE" } });
      await tx.authToken.deleteMany({ where: { userId: record.userId, type: "PASSWORD_RESET", usedAt: null } });
    });
  } catch (error) {
    if (error instanceof TokenAlreadyUsed) return { ok: false, error: INVALID_LINK };
    throw error;
  }
  await revokeAllSessions(record.userId);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Account settings                                                    */
/* ------------------------------------------------------------------ */

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: true } | Failure> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user?.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) {
    return { ok: false, field: "currentPassword", error: "Your current password is not correct." };
  }
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
  return { ok: true };
}

export async function updateProfile(
  userId: string,
  input: { name: string; phone?: string | undefined },
): Promise<{ ok: true } | Failure> {
  try {
    const current = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true } });
    if (!current) return { ok: false, error: "Your account could not be found." };
    const nextPhone = input.phone ?? null;
    const phoneChanged = current.phone !== nextPhone;
    await prisma.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        phone: nextPhone,
        ...(phoneChanged ? { phoneVerifiedAt: null, smsNotificationsEnabled: false, whatsappNotificationsEnabled: false } : {}),
      },
    });
    return { ok: true };
  } catch (error) {
    const conflict = describeConflict(error);
    if (conflict) return conflict;
    throw error;
  }
}
