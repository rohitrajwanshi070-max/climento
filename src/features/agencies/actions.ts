"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { echoValues, formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { agencyProfileSchema } from "./schemas";
import { updateAgencyProfile } from "./service";

export async function updateAgencyProfileAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER"]);
  const parsed = agencyProfileSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  try {
    await enforceSharedRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) {
      const minutes = Math.max(1, Math.ceil(error.retryAfterSeconds / 60));
      return { error: `Too many updates. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, values: echoValues(formData) };
    }
    throw error;
  }

  const result = await updateAgencyProfile(user.id, parsed.data);
  if (!result.ok) {
    return result.field
      ? { fieldErrors: { [result.field]: result.error }, values: echoValues(formData) }
      : { error: result.error, values: echoValues(formData) };
  }
  revalidatePath("/agency");
  revalidatePath("/agencies");
  return { success: "Your agency profile has been updated.", values: echoValues(formData) };
}
