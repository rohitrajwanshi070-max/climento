"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { initiatePartnerPayoutAction } from "@/features/admin/payout-actions";

export function InitiatePartnerPayoutForm({ payoutId }: { payoutId: string }) {
  const [state, action] = useActionState(initiatePartnerPayoutAction, initialFormState);
  return (
    <form action={action} className="mt-4 space-y-3 border-t border-midnight/10 pt-4">
      <input type="hidden" name="payoutId" value={payoutId} />
      <p className="text-xs leading-5 text-slate-600">This sends the reserved amount to the verified RazorpayX fund account. Use only after confirming the payout review.</p>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Submitting payout...">Initiate bank payout</SubmitButton>
    </form>
  );
}
