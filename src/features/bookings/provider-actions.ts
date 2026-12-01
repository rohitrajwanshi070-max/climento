"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { providerBookingDecisionSchema } from "./provider-schemas";
import { decideProviderBooking } from "./provider-service";

export async function decideProviderBookingAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  try {
    enforceRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many booking updates. Please wait and try again." };
    throw error;
  }

  const parsed = providerBookingDecisionSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };

  const result = await decideProviderBooking(user.id, parsed.data);
  if (!result.ok) return { error: result.error };

  revalidatePath("/provider");
  revalidatePath("/provider/bookings");
  revalidatePath("/customer");
  revalidatePath("/providers/[slug]", "page");
  return {
    success: parsed.data.decision === "ACCEPT"
      ? "Booking accepted. The time is now reserved while the customer completes the deposit step."
      : "Booking request rejected. The time is available for other customers again.",
  };
}
