"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { createCategorySchema, updateCategoryFlagsSchema } from "./category-admin-schemas";
import { createAdminCategory, updateAdminCategoryFlag } from "./category-admin-service";

function revalidateCatalogue() {
  revalidatePath("/admin/categories");
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/explore");
  revalidatePath("/provider/services");
  revalidatePath("/agency");
}

export async function createCategoryAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) return { error: "Too many catalogue updates. Please wait and try again." }; console.error("[shared-rate-limit] Category administration blocked"); return { error: "This action is temporarily unavailable. Please try again shortly." }; }
  const parsed = createCategorySchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createAdminCategory(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidateCatalogue();
  return { success: "Category created as inactive. Review it, then activate it when ready." };
}

export async function updateCategoryFlagAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) { if (error instanceof RateLimitedError) throw new Error("Too many catalogue updates. Please wait and try again."); console.error("[shared-rate-limit] Category administration blocked"); throw new Error("This action is temporarily unavailable. Please try again shortly."); }
  const parsed = updateCategoryFlagsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid category update.");
  const result = await updateAdminCategoryFlag(user.id, parsed.data);
  if (!result.ok) throw new Error(result.error);
  revalidateCatalogue();
}
