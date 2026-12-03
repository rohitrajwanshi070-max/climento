"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { availabilityIdSchema, availabilitySlotSchema } from "./availability-schemas";
import { createProviderAvailability, deleteProviderAvailability } from "./availability-service";

async function checkLimit(userId: string): Promise<FormState | null> {
  try {
    await enforceSharedRateLimit("account", userId);
    return null;
  } catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many changes. Please wait a little and try again." };
    console.error("[shared-rate-limit] Provider availability mutation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
}

export async function createProviderAvailabilityAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await checkLimit(user.id);
  if (limited) return limited;
  const parsed = availabilitySlotSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createProviderAvailability(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/provider/availability");
  revalidatePath("/provider");
  return { success: "Calendar entry saved successfully." };
}

export async function deleteProviderAvailabilityAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await checkLimit(user.id);
  if (limited) throw new Error(limited.error);
  const id = availabilityIdSchema.parse(formData.get("id"));
  const result = await deleteProviderAvailability(user.id, id);
  if (!result.ok) throw new Error(result.error);
  revalidatePath("/provider/availability");
  revalidatePath("/provider");
}
