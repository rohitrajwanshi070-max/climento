"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import type { FormState } from "@/features/auth/form-state";
import { queuePartnerPayout } from "./payout-service";
import { initiatePartnerPayout } from "./payout-transfer-service";

export async function queuePartnerPayoutAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { enforceRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many payout actions. Please wait and try again." };
    throw error;
  }
  const commissionId = String(formData.get("commissionId") ?? "").trim();
  if (!commissionId || commissionId.length > 64) return { error: "Invalid commission reference." };
  const result = await queuePartnerPayout(user.id, commissionId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/payouts");
  revalidatePath("/provider");
  revalidatePath("/agency");
  revalidatePath("/notifications");
  return { success: "Payable reserved in the manual payout review queue. No bank transfer was initiated." };
}

"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import type { FormState } from "@/features/auth/form-state";
import { initiatePartnerPayout } from "./payout-transfer-service";

export async function initiatePartnerPayoutAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { enforceRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many payout actions. Please wait and try again." };
    throw error;
  }
  const payoutId = String(formData.get("payoutId") ?? "").trim();
  if (!payoutId || payoutId.length > 64) return { error: "Invalid payout reference." };
  const result = await initiatePartnerPayout(user.id, payoutId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/payouts");
  revalidatePath("/provider/earnings");
  revalidatePath("/agency/earnings");
  revalidatePath("/notifications");
  return { success: result.status === "PAID" ? "RazorpayX confirmed this payout as paid." : "Payout request accepted or already submitted. Final status will be reconciled from signed RazorpayX webhooks." };
}
