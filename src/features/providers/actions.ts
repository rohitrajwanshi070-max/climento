"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { echoValues, formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { providerProfileSchema } from "./schemas";
import { updateProviderProfile } from "./service";

export async function updateProviderProfileAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  const parsed = providerProfileSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };
  }

  try {
    enforceRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) {
      const minutes = Math.max(1, Math.ceil(error.retryAfterSeconds / 60));
      return { error: `Too many updates. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, values: echoValues(formData) };
    }
    throw error;
  }

  const result = await updateProviderProfile(user.id, parsed.data);
  if (!result.ok) {
    return result.field
      ? { fieldErrors: { [result.field]: result.error }, values: echoValues(formData) }
      : { error: result.error, values: echoValues(formData) };
  }
  revalidatePath("/provider");
  return { success: "Your professional profile has been updated.", values: echoValues(formData) };
}
