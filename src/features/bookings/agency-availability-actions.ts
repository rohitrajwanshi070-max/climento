"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { agencyAvailabilityIdSchema, agencyAvailabilitySchema } from "./agency-schemas";
import { createAgencyAvailability, deleteAgencyAvailability } from "./agency-availability-service";
export async function createAgencyAvailabilityAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);
  try { await enforceSharedRateLimit("account", user.id); } catch (e) {
    if (e instanceof RateLimitedError) return { error: "Too many changes. Please wait and try again." };
    console.error("[shared-rate-limit] Agency availability mutation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
  const parsed = agencyAvailabilitySchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createAgencyAvailability(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/agency/availability"); revalidatePath("/services/[slug]", "page");
  return { success: "Agency calendar entry saved." };
}
export async function deleteAgencyAvailabilityAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);
  try { await enforceSharedRateLimit("account", user.id); } catch (e) {
    if (e instanceof RateLimitedError) throw new Error("Too many changes. Please wait and try again.");
    console.error("[shared-rate-limit] Agency availability mutation blocked");
    throw new Error("This action is temporarily unavailable. Please try again shortly.");
  }
  const id = agencyAvailabilityIdSchema.parse(formData.get("id"));
  const result = await deleteAgencyAvailability(user.id, id);
  if (!result.ok) throw new Error(result.error);
  revalidatePath("/agency/availability"); revalidatePath("/services/[slug]", "page");
}
