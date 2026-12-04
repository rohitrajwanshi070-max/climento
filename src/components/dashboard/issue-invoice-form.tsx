"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { issueAdminBookingInvoiceAction } from "@/features/payments/invoice-actions";

export function IssueInvoiceForm({ invoiceId }: { invoiceId: string }) {
  const [state, action] = useActionState(issueAdminBookingInvoiceAction, initialFormState);
  return (
    <div className="mt-3 max-w-sm">
      <form action={action} className="space-y-2">
        <input type="hidden" name="invoiceId" value={invoiceId} />
        {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
        {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
        <SubmitButton pendingLabel="Issuing invoice...">Issue paid booking invoice</SubmitButton>
      </form>
    </div>
  );
}
