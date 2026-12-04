"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { customerBookingCancellationSchema } from "./customer-cancellation-schemas";
import { cancelCustomerBooking } from "./customer-cancellation-service";

export async function cancelCustomerBookingAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  try {
    await enforceSharedRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many booking updates. Please wait and try again." };
    throw error;
  }

  const parsed = customerBookingCancellationSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };

  const result = await cancelCustomerBooking(user.id, parsed.data);
  if (!result.ok) return { error: result.error };

  revalidatePath("/customer");
  revalidatePath(`/customer/bookings/${parsed.data.bookingId}`);
  revalidatePath("/provider");
  revalidatePath("/provider/bookings");
  revalidatePath("/agency");
  revalidatePath("/agency/bookings");
  revalidatePath("/notifications");
  revalidatePath("/providers/[slug]", "page");
  revalidatePath("/services/[slug]", "page");
  return { success: "Your booking has been cancelled. No payment was collected for this booking." };
}
