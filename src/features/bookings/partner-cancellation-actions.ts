"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { partnerBookingCancellationSchema } from "./partner-cancellation-schemas";
import { cancelPartnerBooking } from "./partner-cancellation-service";

export async function cancelPartnerBookingAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many booking updates. Please wait and try again." };
    console.error("[shared-rate-limit] Partner cancellation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
  const parsed = partnerBookingCancellationSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await cancelPartnerBooking(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/provider"); revalidatePath("/provider/bookings");
  revalidatePath("/agency"); revalidatePath("/agency/bookings");
  revalidatePath("/customer"); revalidatePath("/customer/bookings/" + parsed.data.bookingId);
  revalidatePath("/notifications"); revalidatePath("/admin/bookings");
  return { success: "Booking cancelled. The reserved time has been released. No payment was collected." };
}
