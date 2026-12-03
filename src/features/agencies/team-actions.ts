"use server";

import { revalidatePath } from "next/cache";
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
  const { user } = await requireRole(["AGENCY_MEMBER"]);
  const parsed = acceptAgencyInvitationSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "This invitation link is not valid." };
  const limited = await limitedMessage(user.id);
  if (limited) return { error: limited };
  const result = await acceptAgencyInvitation(user.id, parsed.data.token);
  if (!result.ok) return { error: result.error };
  revalidatePath("/agency");
  return { success: "You have joined the agency workspace. Open your agency dashboard to continue." };
}
