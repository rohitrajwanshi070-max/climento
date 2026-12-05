"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import type { FormState } from "@/features/auth/form-state";
import { issueAdminRefund, retryAdminPaymentWebhookEvent } from "./service";

export async function issueAdminRefundAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many refund attempts. Please wait and try again." };
    console.error("[payments] shared rate-limit service unavailable");
    return { error: "Payment security checks are temporarily unavailable. Please try again shortly." };
  }
  const paymentId = String(formData.get("paymentId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const amount = String(formData.get("amount") ?? "").trim();
  if (!paymentId || paymentId.length > 100) return { error: "Invalid payment reference." };
  if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return { fieldErrors: { amount: "Enter a valid INR amount greater than zero (maximum two decimal places)." } };
  if (reason.length < 10 || reason.length > 200) return { fieldErrors: { reason: "Enter a reason between 10 and 200 characters." } };
  const result = await issueAdminRefund(user.id, paymentId, amount, reason);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/payments");
  return { success: "Refund request sent to Razorpay. The final status will update from its signed webhook." };
}

export async function retryAdminPaymentWebhookAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many webhook retry attempts. Please wait and try again." };
    console.error("[payments] shared rate-limit service unavailable");
    return { error: "Payment security checks are temporarily unavailable. Please try again shortly." };
  }
  const eventRecordId = String(formData.get("eventRecordId") ?? "").trim();
  if (!eventRecordId || eventRecordId.length > 64) return { error: "Invalid webhook event reference." };
  const result = await retryAdminPaymentWebhookEvent(user.id, eventRecordId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/payments");
  return { success: "Webhook retry completed. Refresh the payment monitor to review its latest status." };
}
