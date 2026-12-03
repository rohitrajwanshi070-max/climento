"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, PasswordField, SubmitButton, TextField } from "./form-controls";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState(loginAction, initialFormState);
  return (
    <form action={formAction} className="space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <PasswordField label="Password" name="password" autoComplete="current-password" error={state.fieldErrors?.password} />
      <div className="text-right text-sm">
        <Link href="/forgot-password" className="font-semibold text-midnight underline underline-offset-2">
          Forgot your password?
        </Link>
      </div>
      <SubmitButton pendingLabel="Logging in...">Log in</SubmitButton>
    </form>
  );
}
