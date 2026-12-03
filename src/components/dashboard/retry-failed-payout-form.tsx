"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { requeueFailedPartnerPayoutAction } from "@/features/admin/payout-actions";

export function RetryFailedPayoutForm({ payoutId }: { payoutId: string }) {
  const [state, action] = useActionState(requeueFailedPartnerPayoutAction, initialFormState);
  return (
    <form action={action} className="mt-4 space-y-3 border-t border-midnight/10 pt-4">
      <input type="hidden" name="payoutId" value={payoutId} />
      <p className="text-xs leading-5 text-slate-600">Create a fresh payout reservation after the gateway-confirmed failure. Booking allocations stay attached to one payout only; a different administrator must initiate the new transfer.</p>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Creating new payout review...">Requeue failed payout</SubmitButton>
    </form>
  );
}
