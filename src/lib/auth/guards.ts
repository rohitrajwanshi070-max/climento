import "server-only";
import { redirect } from "next/navigation";
import type { Role } from "@/constants/roles";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { dashboardPathFor } from "@/lib/permissions";
import { getSession, type CurrentSession } from "./session";

/** For pages and layouts: sends signed-out visitors to the login page. */
export async function requireUser(next?: string): Promise<CurrentSession> {
  const session = await getSession();
  if (!session) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return session;
}

/** For pages and layouts: signed-in users with the wrong role are sent to their own dashboard. */
export async function requireRole(roles: readonly Role[]): Promise<CurrentSession> {
  const session = await requireUser();
  if (!roles.includes(session.user.role)) redirect(dashboardPathFor(session.user.role));
  return session;
}

/** For login and registration pages: people who are already signed in go to their dashboard. */
export async function redirectIfSignedIn(): Promise<void> {
  const session = await getSession();
  if (session) redirect(dashboardPathFor(session.user.role));
}

/** For API routes: throws instead of redirecting. */
export async function assertSession(roles?: readonly Role[]): Promise<CurrentSession> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError();
  if (roles && !roles.includes(session.user.role)) throw new ForbiddenError();
  return session;
}
