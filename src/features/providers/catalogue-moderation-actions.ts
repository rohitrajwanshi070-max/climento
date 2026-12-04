"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { moderateCatalogueServiceSchema } from "./catalogue-moderation-schemas";
import { moderateCatalogueService } from "./service-catalog-service";

export async function moderateCatalogueServiceAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try {
    await enforceSharedRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) throw new Error("Too many moderation actions. Please wait and try again.");
    console.error("[shared-rate-limit] Catalogue moderation blocked");
    throw new Error("This action is temporarily unavailable. Please try again shortly.");
  }
  const parsed = moderateCatalogueServiceSchema.safeParse({
    serviceId: formData.get("serviceId"),
    decision: formData.get("decision"),
    note: formData.get("note"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Choose a valid moderation decision.");
  const result = await moderateCatalogueService(user.id, parsed.data.serviceId, parsed.data.decision, parsed.data.note);
  if (!result.ok) throw new Error(result.error);
  revalidatePath("/admin/catalogue");
  revalidatePath("/explore");
  revalidatePath("/provider/services");
  revalidatePath("/agency");
}
