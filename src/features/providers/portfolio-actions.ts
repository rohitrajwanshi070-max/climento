"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { portfolioIdSchema, portfolioSchema } from "./portfolio-schemas";
import { createProviderPortfolio, deleteProviderPortfolio, setProviderPortfolioPublished, updateProviderPortfolio } from "./portfolio-service";

async function rateLimit(userId: string): Promise<FormState | null> {
  try { await enforceSharedRateLimit("account", userId); return null; }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many changes. Please try again later." };
    console.error("[shared-rate-limit] User mutation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
}

export async function createPortfolioAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await rateLimit(user.id); if (limited) return limited;
  const parsed = portfolioSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createProviderPortfolio(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/provider/portfolio"); revalidatePath("/provider");
  return { success: "Portfolio project created. Add photos or videos before publishing." };
}

export async function updatePortfolioAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await rateLimit(user.id); if (limited) return limited;
  const values = formDataToObject(formData);
  const id = portfolioIdSchema.safeParse(values.id);
  const parsed = portfolioSchema.safeParse(values);
  if (!id.success || !parsed.success) return { fieldErrors: parsed.success ? { id: "Invalid project." } : zodFieldErrors(parsed.error) };
  const result = await updateProviderPortfolio(user.id, id.data, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/provider/portfolio"); revalidatePath("/provider");
  return { success: "Portfolio project updated." };
}

export async function deletePortfolioAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await rateLimit(user.id); if (limited) throw new Error(limited.error);
  const id = portfolioIdSchema.parse(formData.get("id"));
  const result = await deleteProviderPortfolio(user.id, id);
  if (!result.ok) throw new Error(result.error);
  revalidatePath("/provider/portfolio"); revalidatePath("/provider");
}

export async function togglePortfolioPublishedAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await rateLimit(user.id); if (limited) throw new Error(limited.error);
  const id = portfolioIdSchema.parse(formData.get("id"));
  const publish = formData.get("publish") === "true";
  const result = await setProviderPortfolioPublished(user.id, id, publish);
  if (!result.ok) throw new Error(result.error);
  revalidatePath("/provider/portfolio"); revalidatePath("/provider");
}
