"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { saveCustomerInvoiceBillingDetails } from "./service";
import type { FormState } from "@/features/auth/form-state";

export async function saveCustomerInvoiceBillingDetailsAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many billing updates. Please wait and try again." };
    console.error("[payments] invoice billing rate-limit unavailable");
    return { error: "Billing security checks are temporarily unavailable." };
  }
  const invoiceId = String(formData.get("invoiceId") ?? "").trim();
  const billingName = String(formData.get("billingName") ?? "").trim();
  const billingAddress = String(formData.get("billingAddress") ?? "").trim();
  const billingGstin = String(formData.get("billingGstin") ?? "").trim().toUpperCase();
  if (!invoiceId || invoiceId.length > 100) return { error: "Invalid invoice reference." };
  if (billingName.length < 2 || billingName.length > 120) return { fieldErrors: { billingName: "Enter a billing name between 2 and 120 characters." } };
  if (billingAddress.length < 10 || billingAddress.length > 500) return { fieldErrors: { billingAddress: "Enter a complete billing address (10–500 characters)." } };
  if (billingGstin && !/^[0-9A-Z]{15}$/.test(billingGstin)) return { fieldErrors: { billingGstin: "Enter a 15-character GSTIN or leave it blank." } };
  const result = await saveCustomerInvoiceBillingDetails(user.id, { invoiceId, billingName, billingAddress, billingGstin });
  if (!result.ok) return { error: result.error };
  revalidatePath("/customer/bookings/[id]/receipt", "page");
  revalidatePath("/customer/bookings/[id]", "page");
  return { success: "Billing details saved. Climento can now review the invoice draft." };
}
