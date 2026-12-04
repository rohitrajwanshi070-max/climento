"use client";

import { useActionState } from "react";
import { registerAgencyMemberAction } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, PasswordPairFields, SubmitButton, TermsField, TextField } from "./form-controls";

export function AgencyMemberRegisterForm() {
  const [state, formAction] = useActionState(registerAgencyMemberAction, initialFormState);
  const errors = state.fieldErrors;
  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      <TextField label="Full name" name="name" autoComplete="name" defaultValue={state.values?.name} error={errors?.name} />
      <TextField label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={errors?.email} />
      <TextField label="Mobile number (optional)" name="phone" type="tel" autoComplete="tel" inputMode="tel" hint="10-digit Indian mobile number." defaultValue={state.values?.phone} error={errors?.phone} />
      <PasswordPairFields errors={errors} />
      <TermsField error={errors?.acceptTerms} />
      <p className="text-xs leading-5 text-slate-500">Creating an account does not give access to any studio. An agency owner must invite you, and you must accept that invitation after verifying your email.</p>
      <SubmitButton pendingLabel="Creating your account...">Create team-member account</SubmitButton>
    </form>
  );
}
