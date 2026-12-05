"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { customerRescheduleRequestSchema, providerRescheduleDecisionSchema } from "./reschedule-schemas";
import { createCustomerRescheduleRequest, decideRescheduleRequest } from "./reschedule-service";

export async function requestCustomerRescheduleAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  try { await enforceSharedRateLimit("account", user.id); } catch (error) { if (error instanceof RateLimitedError) return { error: "Too many booking updates. Please wait and try again." }; console.error("[shared-rate-limit] Reschedule mutation blocked"); return { error: "This action is temporarily unavailable. Please try again shortly." }; }
  const parsed = customerRescheduleRequestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createCustomerRescheduleRequest(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/customer"); revalidatePath(`/customer/bookings/${parsed.data.bookingId}`); revalidatePath("/provider/bookings"); revalidatePath("/agency/bookings"); revalidatePath("/notifications");
  return { success: "Your reschedule request has been sent to the professional. Your original booking time remains reserved until they approve it." };
}

export async function decideRescheduleRequestAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"]);
  try { await enforceSharedRateLimit("account", user.id); } catch (error) { if (error instanceof RateLimitedError) return { error: "Too many booking updates. Please wait and try again." }; console.error("[shared-rate-limit] Reschedule mutation blocked"); return { error: "This action is temporarily unavailable. Please try again shortly." }; }
  const parsed = providerRescheduleDecisionSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await decideRescheduleRequest(user.id, parsed.data.requestId, parsed.data.decision);
  if (!result.ok) return { error: result.error };
  revalidatePath("/provider"); revalidatePath("/provider/bookings"); revalidatePath("/agency"); revalidatePath("/agency/bookings"); revalidatePath("/customer"); revalidatePath("/customer/bookings/[id]", "page"); revalidatePath("/notifications");
  revalidatePath("/providers/[slug]", "page");
  return { success: parsed.data.decision === "APPROVE" ? "The booking has been moved to the requested time." : "The reschedule request was declined. The original booking time is unchanged." };
}
