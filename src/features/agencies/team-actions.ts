"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getRequestMeta } from "@/lib/auth/request";
import { createSession, getSession } from "@/lib/auth/session";
import { agencyMemberRegisterSchema } from "@/features/auth/schemas";
import { registerInvitedAgencyMember } from "@/features/auth/service";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { acceptAgencyInvitationSchema, inviteAgencyMemberSchema, revokeAgencyInvitationSchema, updateAgencyMemberSchema } from "./team-schemas";
import { acceptAgencyInvitation, createAgencyInvitation, revokeAgencyInvitation, updateAgencyMember } from "./team-service";

async function limitedMessage(userId: string): Promise<string | null> {
  try { await enforceSharedRateLimit("account", userId); return null; }
  catch (error) {
    if (error instanceof RateLimitedError) {
      const minutes = Math.max(1, Math.ceil(error.retryAfterSeconds / 60));
      return `Too many changes. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
    }
    console.error("[shared-rate-limit] Agency team mutation blocked");
    return "This action is temporarily unavailable. Please try again shortly.";
  }
}

export async function createAgencyInvitationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER"]);
  const parsed = inviteAgencyMemberSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const limited = await limitedMessage(user.id);
  if (limited) return { error: limited };
  const result = await createAgencyInvitation(user.id, parsed.data);
  if (!result.ok) return result.field ? { fieldErrors: { [result.field]: result.error } } : { error: result.error };
  revalidatePath("/agency");
  return { success: result.message, values: { invitationUrl: result.invitationUrl ?? "" } };
}

export async function updateAgencyMemberAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER"]);
  const object = formDataToObject(formData);
  const permissions = formData.getAll("permissions").filter((value): value is string => typeof value === "string");
  const parsed = updateAgencyMemberSchema.safeParse({ ...object, permissions });
  if (!parsed.success) return { error: zodFieldErrors(parsed.error).permissions ?? "Please review the team member settings." };
  const limited = await limitedMessage(user.id);
  if (limited) return { error: limited };
  const result = await updateAgencyMember(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/agency");
  return { success: "Team member permissions and status updated." };
}

export async function revokeAgencyInvitationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER"]);
  const parsed = revokeAgencyInvitationSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "This invitation could not be identified." };
  const limited = await limitedMessage(user.id);
  if (limited) return { error: limited };
  const result = await revokeAgencyInvitation(user.id, parsed.data.invitationId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/agency");
  return { success: "Invitation revoked." };
}

export async function acceptAgencyInvitationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  // Do not wrap authentication in a catch that can swallow Next.js redirect
  // control-flow exceptions. Server Actions should return form state for auth
  // failures instead of attempting a page redirect.
  let session;
  try {
    session = await getSession();
  } catch (error) {
    console.error("[agency-invitation] session lookup failed", error);
    return { error: "Your session could not be verified. Refresh the page and sign in again." };
  }
  if (!session) return { error: "Your session has expired. Sign in again with the invited team-member account." };
  if (session.user.role !== "AGENCY_MEMBER") {
    return { error: "Sign in with the invited agency team-member account to accept this invitation." };
  }

  const parsed = acceptAgencyInvitationSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "This invitation link is not valid." };

  try {
    const limited = await limitedMessage(session.user.id);
    if (limited) return { error: limited };

    const result = await acceptAgencyInvitation(session.user.id, parsed.data.token);
    if (!result.ok) return { error: result.error };

    return { success: "You have joined the agency workspace. Open your agency dashboard to continue." };
  } catch (error) {
    console.error("[agency-invitation] acceptance action failed", error);
    return { error: "We couldn't accept this invitation right now. Please refresh and try again, or contact the agency owner." };
  }
}

export async function registerFromAgencyInvitationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = agencyMemberRegisterSchema.safeParse(formDataToObject(formData));
  const token = formData.get("token");
  if (!parsed.success || typeof token !== "string" || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return { error: "Please check the invitation details and complete every required field." };
  }
  const meta = await getRequestMeta();
  try { await enforceSharedRateLimit("register", meta.ip); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many registration attempts. Please try again later." };
    console.error("[agency-invitation] registration rate limit unavailable");
    return { error: "Security checks are temporarily unavailable. Please try again shortly." };
  }
  const result = await registerInvitedAgencyMember({ name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone, password: parsed.data.password }, token);
  if (!result.ok) return result.field ? { fieldErrors: { [result.field]: result.error } } : { error: result.error };
  await createSession(result.userId, meta);
  redirect(`/agency/invitations/${token}?registered=1`);
}
