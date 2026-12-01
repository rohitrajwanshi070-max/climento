"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { bookingRequestSchema } from "./schemas";
import { agencyBookingAssignmentSchema, agencyBookingDecisionSchema } from "./agency-schemas";
import { assignAgencyBooking, createAgencyBookingRequest, decideAgencyBooking } from "./agency-service";

function limit(userId: string): FormState | null {
  try { enforceRateLimit("account", userId); return null; }
  catch (error) { if (error instanceof RateLimitedError) return { error: "Too many booking updates. Please wait and try again." }; throw error; }
}
export async function createAgencyBookingRequestAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  const blocked = limit(user.id); if (blocked) return blocked;
  const parsed = bookingRequestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createAgencyBookingRequest(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/customer"); revalidatePath("/agency/bookings"); revalidatePath("/notifications");
  return { success: `Agency booking request sent. Reference: ${result.reference}. No payment has been collected yet.` };
}
export async function decideAgencyBookingAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);
  const blocked = limit(user.id); if (blocked) return blocked;
  const parsed = agencyBookingDecisionSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "Invalid booking decision." };
  const result = await decideAgencyBooking(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/agency"); revalidatePath("/agency/bookings"); revalidatePath("/customer"); revalidatePath("/notifications");
  return { success: "Booking decision saved." };
}
export async function assignAgencyBookingAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);
  const blocked = limit(user.id); if (blocked) return blocked;
  const parsed = agencyBookingAssignmentSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "Choose a valid team member." };
  const result = await assignAgencyBooking(user.id, parsed.data.bookingId, parsed.data.memberId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/agency"); revalidatePath("/agency/bookings"); revalidatePath("/notifications");
  return { success: "Booking assigned to the selected team member." };
}
