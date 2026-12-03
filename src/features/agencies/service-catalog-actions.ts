"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { providerPackageSchema, providerServiceSchema, providerServiceIdSchema } from "@/features/providers/service-catalog-schemas";
import { archiveAgencyService, createAgencyPackage, createAgencyService, submitAgencyService } from "./service-catalog";

async function limit(userId: string): Promise<FormState | null> {
  try { await enforceSharedRateLimit("account", userId); return null; }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many changes. Please wait and try again." };
    console.error("[shared-rate-limit] Agency mutation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
}
function refresh() { revalidatePath("/agency/services"); revalidatePath("/agency"); revalidatePath("/explore"); }
export async function createAgencyServiceAction(_state: FormState, data: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]); const blocked = await limit(user.id); if (blocked) return blocked;
  const parsed = providerServiceSchema.safeParse(formDataToObject(data)); if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createAgencyService(user.id, parsed.data); if (!result.ok) return { error: result.error }; refresh(); return { success: "Service saved as a draft. Add a package before submitting." };
}
export async function createAgencyPackageAction(_state: FormState, data: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]); const blocked = await limit(user.id); if (blocked) return blocked;
  const parsed = providerPackageSchema.safeParse(formDataToObject(data)); if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createAgencyPackage(user.id, parsed.data); if (!result.ok) return { error: result.error }; refresh(); return { success: "Package added." };
}
export async function submitAgencyServiceAction(data: FormData): Promise<void> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]); const blocked = await limit(user.id); if (blocked) throw new Error(blocked.error);
  const id = providerServiceIdSchema.parse(data.get("id")); const submit = data.get("submit") === "true";
  const result = await submitAgencyService(user.id, id, submit); if (!result.ok) throw new Error(result.error); refresh();
}
export async function archiveAgencyServiceAction(data: FormData): Promise<void> {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]); const blocked = await limit(user.id); if (blocked) throw new Error(blocked.error);
  const id = providerServiceIdSchema.parse(data.get("id")); const result = await archiveAgencyService(user.id, id); if (!result.ok) throw new Error(result.error); refresh();
}
