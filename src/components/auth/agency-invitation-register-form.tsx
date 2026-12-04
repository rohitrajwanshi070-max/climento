"use client";

import { useActionState } from "react";
import { registerFromAgencyInvitationAction } from "@/features/agencies/team-actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, PasswordPairFields, SubmitButton, TermsField, TextField } from "./form-controls";

export function AgencyInvitationRegisterForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(registerFromAgencyInvitationAction, initialFormState);
  const errors = state.fieldErrors;
  return <form action={action} className="space-y-5" noValidate>
    <input type="hidden" name="token" value={token} />
    {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
    <TextField label="Invited email" name="email" type="email" autoComplete="email" defaultValue={email} error={errors?.email} />
    <TextField label="Full name" name="name" autoComplete="name" defaultValue={state.values?.name} error={errors?.name} />
    <TextField label="Mobile number (optional)" name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={state.values?.phone} error={errors?.phone} />
    <PasswordPairFields errors={errors} />
    <TermsField error={errors?.acceptTerms} />
    <p className="text-xs leading-5 text-slate-500">The invitation is bound to this email. You must verify it before joining the agency.</p>
    <SubmitButton pendingLabel="Creating account...">Create account and continue</SubmitButton>
  </form>;
}
