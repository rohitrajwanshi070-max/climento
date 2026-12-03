import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Role } from "@/constants/roles";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE } from "./constants";
import { generateToken, hashToken } from "./tokens";

const DAY_MS = 86_400_000;
const ROLLING_DAYS = 30; // a session stays valid this long after its last use
const ABSOLUTE_DAYS = 90; // and never longer than this after sign-in
const TOUCH_AFTER_MS = 15 * 60 * 1000; // refresh "last used" at most this often

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
  avatarUrl: string | null;
}

export interface CurrentSession {
  sessionId: string;
  user: SessionUser;
}

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

/**
 * Starts a new session and sets the cookie. Any session the browser already had is ended first, so a
 * session id planted before sign-in is never reused (session fixation).
 */
export async function createSession(
  userId: string,
  meta: { ip?: string; userAgent?: string | null } = {},
): Promise<void> {
  await destroyCurrentSession();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + ROLLING_DAYS * DAY_MS);
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      ipAddress: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      expiresAt,
    },
  });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

/** The signed-in user for this request, or null. Checked against the database on every request. */
export const getSession = cache(async (): Promise<CurrentSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      createdAt: true,
      expiresAt: true,
      revokedAt: true,
      lastUsedAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          avatarUrl: true,
          deletedAt: true,
        },
      },
    },
  });
  if (!row || row.revokedAt) return null;

  const now = Date.now();
  if (row.expiresAt.getTime() <= now) return null;
  if (now - row.createdAt.getTime() > ABSOLUTE_DAYS * DAY_MS) return null;
  const { user } = row;
  if (user.deletedAt || (user.status !== "ACTIVE" && user.status !== "PENDING_VERIFICATION")) return null;

  if (now - row.lastUsedAt.getTime() > TOUCH_AFTER_MS) {
    // Rolling expiry. A failure here must never log the person out.
    prisma.session
      .update({
        where: { id: row.id },
        data: { lastUsedAt: new Date(now), expiresAt: new Date(now + ROLLING_DAYS * DAY_MS) },
      })
      .catch((error: unknown) => console.error("[session] could not refresh last-used time", error));
  }

  return {
    sessionId: row.id,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      emailVerified: user.emailVerifiedAt !== null,
      avatarUrl: user.avatarUrl,
    },
  };
});

/** Signs out this browser: revokes the session in the database and removes the cookie. */
export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return;
  await prisma.session.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
  cookieStore.delete(SESSION_COOKIE);
}

/** Signs the person out everywhere except the browser they are using now. */
export async function revokeOtherSessions(userId: string, keepSessionId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null, id: { not: keepSessionId } },
    data: { revokedAt: new Date() },
  });
}

/** Signs the person out on every device (used after a password reset). */
export async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}
