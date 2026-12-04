"use client";
import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { addAgencyPayoutAccountAction, addProviderPayoutAccountAction } from "@/features/providers/payout-account-actions";

export function PayoutBankAccountForm({ ownerKind }: { ownerKind: "PROVIDER" | "AGENCY" }) {
  const actionToUse = ownerKind === "PROVIDER" ? addProviderPayoutAccountAction : addAgencyPayoutAccountAction;
  const [state, action] = useActionState(actionToUse, initialFormState);
  return <form action={action} className="mt-5 grid gap-4 sm:grid-cols-2">
    <label className="text-sm font-semibold text-midnight">Account holder name<input name="accountHolderName" autoComplete="name" required maxLength={100} className="mt-2 h-12 w-full rounded-xl border border-midnight/15 bg-white px-4 text-sm font-normal outline-none focus:border-midnight" /></label>
    <label className="text-sm font-semibold text-midnight">IFSC code<input name="ifsc" required minLength={11} maxLength={11} autoCapitalize="characters" autoComplete="off" placeholder="SBIN0001234" className="mt-2 h-12 w-full rounded-xl border border-midnight/15 bg-white px-4 text-sm font-normal uppercase outline-none focus:border-midnight" /></label>
    <label className="text-sm font-semibold text-midnight">Bank account number<input name="accountNumber" inputMode="numeric" autoComplete="off" required minLength={8} maxLength={18} className="mt-2 h-12 w-full rounded-xl border border-midnight/15 bg-white px-4 text-sm font-normal outline-none focus:border-midnight" /></label>
    <label className="text-sm font-semibold text-midnight">Confirm account number<input name="confirmAccountNumber" inputMode="numeric" autoComplete="off" required minLength={8} maxLength={18} className="mt-2 h-12 w-full rounded-xl border border-midnight/15 bg-white px-4 text-sm font-normal outline-none focus:border-midnight" /></label>
    {state.error ? <div className="sm:col-span-2"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
    {state.success ? <div className="sm:col-span-2"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
    <div className="sm:col-span-2"><SubmitButton pendingLabel="Registering securely...">Register payout bank account</SubmitButton></div>
    <p className="sm:col-span-2 text-xs leading-5 text-slate-500">Your full account number is sent directly to RazorpayX over HTTPS and is not stored in Climento. Only the masked number and RazorpayX fund-account reference are saved. Payouts remain disabled until Climento verifies the destination.</p>
  </form>;
}
