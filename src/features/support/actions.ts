"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { createSupportTicketSchema, supportMessageSchema, supportPrioritySchema, supportStatusSchema } from "./schemas";
import { createSupportTicket, replyToSupportTicket, updateSupportTicketPriority, updateSupportTicketStatus } from "./service";

const ACCOUNT_ROLES = ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"] as const;

async function rateLimit(userId: string): Promise<FormState | null> {
  try { await enforceSharedRateLimit("account", userId); return null; }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many support updates. Please wait and try again." };
    console.error("[support] shared rate-limit service unavailable");
    return { error: "Support security checks are temporarily unavailable. Please try again shortly." };
  }
}

export async function createSupportTicketAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(ACCOUNT_ROLES);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = createSupportTicketSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createSupportTicket(user.id, user.role, parsed.data);
  if (!result.ok) return { error: result.error };
  if (!result.ticketId) return { error: "Your request was created, but we could not open its conversation. Please check your support list." };
  revalidatePath("/support");
  redirect(`/support/${result.ticketId}`);
}

export async function replyToSupportTicketAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(ACCOUNT_ROLES);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = supportMessageSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await replyToSupportTicket(user.id, user.role, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/support");
  revalidatePath(`/support/${parsed.data.ticketId}`);
  revalidatePath("/admin/support");
  return { success: "Your reply has been sent." };
}

export async function updateSupportTicketStatusAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = supportStatusSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "Choose a valid support status." };
  const result = await updateSupportTicketStatus(user.id, parsed.data.ticketId, parsed.data.status);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/support");
  revalidatePath("/support");
  revalidatePath(`/support/${parsed.data.ticketId}`);
  return { success: "Support request status updated." };
}

export async function updateSupportTicketPriorityAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = supportPrioritySchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "Choose a valid support priority." };
  const result = await updateSupportTicketPriority(user.id, parsed.data.ticketId, parsed.data.priority);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/support");
  revalidatePath(`/support/${parsed.data.ticketId}`);
  revalidatePath("/support");
  return { success: "Support priority updated." };
}
