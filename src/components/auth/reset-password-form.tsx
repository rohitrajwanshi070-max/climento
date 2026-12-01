"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, PasswordPairFields, SubmitButton } from "./form-controls";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(resetPasswordAction, initialFormState);
  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      <PasswordPairFields passwordLabel="New password" errors={state.fieldErrors} />
      <SubmitButton pendingLabel="Saving...">Set new password</SubmitButton>
    </form>
  );
}
