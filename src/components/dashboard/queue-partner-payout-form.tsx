"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { queuePartnerPayoutAction } from "@/features/admin/payout-actions";

export function QueuePartnerPayoutForm({ commissionId }: { commissionId: string }) {
  const [state, action] = useActionState(queuePartnerPayoutAction, initialFormState);
  return (
    <form action={action} className="mt-4 space-y-3 border-t border-midnight/10 pt-4">
      <input type="hidden" name="commissionId" value={commissionId} />
      <p className="text-xs leading-5 text-slate-600">Reserve this single booking payable for manual payout review. This does not send money.</p>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Reserving payable...">Queue for payout review</SubmitButton>
    </form>
  );
}
