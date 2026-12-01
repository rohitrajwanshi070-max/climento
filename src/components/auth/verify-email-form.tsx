"use client";

import Link from "next/link";
import { useActionState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { verifyEmailAction } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, SubmitButton } from "./form-controls";

/** The link only shows a button. Verifying needs a click, so mail scanners that open links cannot use it up. */
export function VerifyEmailForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(verifyEmailAction, initialFormState);

  if (state.success) {
    return (
      <div className="space-y-5">
        <FormAlert tone="success">{state.success}</FormAlert>
        <Link href="/login" className={buttonStyles({ variant: "dark", size: "lg", className: "w-full" })}>
          Continue
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      <SubmitButton pendingLabel="Verifying...">Verify my email</SubmitButton>
    </form>
  );
}
