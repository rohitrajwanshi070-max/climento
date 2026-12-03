"use client";
import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { rejectPayoutAccountAction } from "@/features/admin/payout-actions";

export function RejectPayoutAccountForm({ payoutAccountId }: { payoutAccountId: string }) {
  const [state, action] = useActionState(rejectPayoutAccountAction, initialFormState);
  return <form action={action} className="mt-4 space-y-3 border-t border-midnight/10 pt-4">
    <input type="hidden" name="payoutAccountId" value={payoutAccountId} />
    <label className="block text-xs font-semibold text-slate-700">Reason for rejection
      <textarea name="reason" required minLength={10} maxLength={300} rows={2} placeholder="Example: IFSC or account holder details do not match the RazorpayX destination." className="mt-2 w-full rounded-xl border border-midnight/15 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-midnight" />
    </label>
    {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
    {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
    <SubmitButton pendingLabel="Rejecting destination...">Reject and notify partner</SubmitButton>
  </form>;
}
