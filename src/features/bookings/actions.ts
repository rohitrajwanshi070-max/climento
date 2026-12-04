"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { bookingRequestSchema } from "./schemas";
import { createCustomerBookingRequest } from "./service";

export async function createBookingRequestAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  try {
    await enforceSharedRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many booking attempts. Please wait a little and try again." };
    console.error("[bookings] shared rate-limit service unavailable");
    return { error: "Booking security checks are temporarily unavailable. Please try again shortly." };
  }

  const parsed = bookingRequestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };

  const result = await createCustomerBookingRequest(user.id, parsed.data);
  if (!result.ok) return { error: result.error };

  revalidatePath("/customer");
  revalidatePath("/provider");
  return { success: `Request sent successfully. Your reference is ${result.reference}. No payment has been collected yet.` };
}
