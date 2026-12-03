"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { disputeMessageSchema, openDisputeSchema, updateDisputeSchema, reconcileDisputeFinancialsSchema } from "./schemas";
import { addDisputeMessage, openBookingDispute, updateDisputeByAdmin, reconcileCustomerDisputeFinancials } from "./service";

async function rateLimit(userId: string): Promise<FormState | null> {
  try { await enforceSharedRateLimit("account", userId); return null; }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many dispute updates. Please wait and try again." };
    console.error("[shared-rate-limit] Dispute mutation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
}

export async function openBookingDisputeAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = openDisputeSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await openBookingDispute(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/customer");
  revalidatePath(`/customer/bookings/${parsed.data.bookingId}`);
  revalidatePath("/admin/disputes");
  return { success: "Your dispute has been submitted for Climento review." };
}

export async function updateDisputeAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = updateDisputeSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), error: "Please check the dispute decision and resolution note." };
  const result = await updateDisputeByAdmin(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/disputes");
  revalidatePath("/customer");
  return { success: "Dispute updated." };
}


export async function addDisputeMessageAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = disputeMessageSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await addDisputeMessage(user.id, user.role, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/disputes");
  revalidatePath("/customer");
  revalidatePath("/customer/bookings/[id]", "page");
  revalidatePath("/provider/bookings");
  revalidatePath("/agency/bookings");
  return { success: "Your response and evidence notes have been added to the dispute." };
}


export async function reconcileDisputeFinancialsAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = reconcileDisputeFinancialsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), error: "Enter a clear financial reconciliation note (at least 20 characters)." };
  const result = await reconcileCustomerDisputeFinancials(user.id, parsed.data.disputeId, parsed.data.note);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/disputes");
  revalidatePath("/admin/payouts");
  return { success: "Financial records reconciled. Payout eligibility will still run its independent checks." };
}
