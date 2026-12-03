"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { issueAdminBookingInvoice } from "./service";
import type { FormState } from "@/features/auth/form-state";

export async function issueAdminBookingInvoiceAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many invoice actions. Please wait and try again." };
    console.error("[payments] invoice issuance rate-limit unavailable");
    return { error: "Finance security checks are temporarily unavailable." };
  }
  const invoiceId = String(formData.get("invoiceId") ?? "").trim();
  if (!invoiceId || invoiceId.length > 100) return { error: "Invalid invoice reference." };
  const result = await issueAdminBookingInvoice(user.id, invoiceId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/invoices");
  revalidatePath("/customer");
  revalidatePath("/customer/bookings/[id]/receipt", "page");
  revalidatePath("/customer/bookings/[id]/invoice", "page");
  revalidatePath("/customer/bookings/[id]", "page");
  return { success: "Issued paid booking invoice " + result.data.number + "." };
}
