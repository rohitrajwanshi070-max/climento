"use client";
import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { verifyPayoutAccountAction } from "@/features/admin/payout-actions";

export function VerifyPayoutAccountForm({ payoutAccountId }: { payoutAccountId: string }) {
  const [state, action] = useActionState(verifyPayoutAccountAction, initialFormState);
  return <form action={action} className="mt-4 space-y-3 border-t border-midnight/10 pt-4">
    <input type="hidden" name="payoutAccountId" value={payoutAccountId} />
    <label className="flex items-start gap-2 text-xs leading-5 text-slate-600"><input type="checkbox" name="confirmation" value="CONFIRM_BANK_REVIEW" required className="mt-1" /><span>I checked this exact RazorpayX fund account and bank destination in the RazorpayX dashboard. The account holder and masked bank details match the partner&apos;s submitted information.</span></label>
    {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
    {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
    <SubmitButton pendingLabel="Verifying destination...">Approve payout destination</SubmitButton>
  </form>;
}
