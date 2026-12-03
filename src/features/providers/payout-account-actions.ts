"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import type { FormState } from "@/features/auth/form-state";
import { addPartnerBankAccount } from "./payout-account-service";

async function submit(userId: string, kind: "PROVIDER" | "AGENCY", formData: FormData): Promise<FormState> {
  try { await enforceSharedRateLimit("account", userId); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many attempts. Please wait before trying again." };
    console.error("[shared-rate-limit] Payout account mutation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
  const result = await addPartnerBankAccount(userId, kind, {
    accountHolderName: String(formData.get("accountHolderName") ?? ""),
    accountNumber: String(formData.get("accountNumber") ?? ""),
    confirmAccountNumber: String(formData.get("confirmAccountNumber") ?? ""),
    ifsc: String(formData.get("ifsc") ?? ""),
  });
  if (!result.ok) return { error: result.error };
  revalidatePath(kind === "PROVIDER" ? "/provider/earnings" : "/agency/earnings");
  revalidatePath("/admin/payouts");
  return { success: "Bank account registered with RazorpayX. It is pending Climento verification and cannot receive payouts yet." };
}
export async function addProviderPayoutAccountAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  return submit(user.id, "PROVIDER", formData);
}
export async function addAgencyPayoutAccountAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["AGENCY_OWNER"]);
  return submit(user.id, "AGENCY", formData);
}
