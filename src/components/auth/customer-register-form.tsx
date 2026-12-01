"use client";

import { useActionState } from "react";
import { registerCustomerAction } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, PasswordPairFields, SubmitButton, TermsField, TextField } from "./form-controls";

export function CustomerRegisterForm() {
  const [state, formAction] = useActionState(registerCustomerAction, initialFormState);
  const errors = state.fieldErrors;
  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      <TextField label="Full name" name="name" autoComplete="name" defaultValue={state.values?.name} error={errors?.name} />
      <TextField label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={errors?.email} />
      <TextField
        label="Mobile number (optional)"
        name="phone"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        hint="10-digit Indian mobile number."
        defaultValue={state.values?.phone}
        error={errors?.phone}
      />
      <PasswordPairFields errors={errors} />
      <TermsField error={errors?.acceptTerms} />
      <SubmitButton pendingLabel="Creating your account...">Create account</SubmitButton>
    </form>
  );
}
