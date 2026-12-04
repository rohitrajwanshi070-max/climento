"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { moderateReviewSchema, submitReviewSchema } from "./schemas";
import { moderateBookingReview, submitBookingReview } from "./service";

async function rateLimit(userId: string): Promise<FormState | null> {
  try { await enforceSharedRateLimit("account", userId); return null; }
  catch (error) { if (error instanceof RateLimitedError) return { error: "Too many review updates. Please wait and try again." }; throw error; }
}

export async function submitBookingReviewAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = submitReviewSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await submitBookingReview(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/customer");
  revalidatePath("/customer/bookings");
  return { success: "Thank you. Your review has been submitted and will appear after moderation." };
}

export async function moderateBookingReviewAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const blocked = await rateLimit(user.id); if (blocked) return blocked;
  const parsed = moderateReviewSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "Choose a valid moderation decision." };
  const result = await moderateBookingReview(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/reviews");
  revalidatePath("/customer");
  revalidatePath("/customer/bookings/[id]", "page");
  revalidatePath("/providers/[slug]", "page");
  revalidatePath("/agencies/[slug]", "page");
  return { success: parsed.data.decision === "PUBLISH" ? "Review published." : "Review rejected." };
}
