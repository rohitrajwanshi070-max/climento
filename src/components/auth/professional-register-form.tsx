"use client";

import { useActionState } from "react";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import { registerProviderAction } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, PasswordPairFields, SelectField, SubmitButton, TermsField, TextField } from "./form-controls";

const TYPE_OPTIONS = Object.entries(PROVIDER_TYPE_LABELS).map(([value, label]) => ({ value, label }));

export function ProfessionalRegisterForm() {
  const [state, formAction] = useActionState(registerProviderAction, initialFormState);
  const errors = state.fieldErrors;
  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      <TextField label="Your full name" name="name" autoComplete="name" defaultValue={state.values?.name} error={errors?.name} />
      <TextField
        label="Studio or professional name"
        name="displayName"
        hint="This is the name customers will see."
        defaultValue={state.values?.displayName}
        error={errors?.displayName}
      />
      <SelectField label="What do you do?" name="type" options={TYPE_OPTIONS} defaultValue={state.values?.type} error={errors?.type} />
      <TextField label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={errors?.email} />
      <TextField
        label="Mobile number"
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
      <SubmitButton pendingLabel="Creating your profile...">Create professional account</SubmitButton>
    </form>
  );
}
