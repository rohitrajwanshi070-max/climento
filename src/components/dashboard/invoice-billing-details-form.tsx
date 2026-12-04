"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { saveCustomerInvoiceBillingDetailsAction } from "@/features/payments/billing-actions";

export function InvoiceBillingDetailsForm({ invoiceId, billingName, billingAddress, billingGstin }: { invoiceId: string; billingName: string | null; billingAddress: string | null; billingGstin: string | null }) {
  const [state, action] = useActionState(saveCustomerInvoiceBillingDetailsAction, initialFormState);
  return (
    <form action={action} className="mt-4 space-y-3 rounded-xl border border-midnight/10 bg-white p-4">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <div><label htmlFor="invoice-billing-name" className="block text-xs font-bold text-midnight">Billing name</label><input id="invoice-billing-name" name="billingName" required minLength={2} maxLength={120} defaultValue={billingName ?? ""} className="mt-1 w-full rounded-lg border border-midnight/15 px-3 py-2 text-sm" /></div>
      <div><label htmlFor="invoice-billing-address" className="block text-xs font-bold text-midnight">Billing address</label><textarea id="invoice-billing-address" name="billingAddress" required minLength={10} maxLength={500} rows={3} defaultValue={billingAddress ?? ""} className="mt-1 w-full rounded-lg border border-midnight/15 px-3 py-2 text-sm" /></div>
      <div><label htmlFor="invoice-billing-gstin" className="block text-xs font-bold text-midnight">GSTIN (optional)</label><input id="invoice-billing-gstin" name="billingGstin" maxLength={15} defaultValue={billingGstin ?? ""} placeholder="15-character GSTIN, if applicable" className="mt-1 w-full rounded-lg border border-midnight/15 px-3 py-2 text-sm uppercase" /></div>
      <p className="text-xs leading-5 text-slate-500">These details are for the commercial booking invoice record. Saving a GSTIN does not make this a GST tax invoice.</p>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Saving billing details...">Save billing details</SubmitButton>
    </form>
  );
}
