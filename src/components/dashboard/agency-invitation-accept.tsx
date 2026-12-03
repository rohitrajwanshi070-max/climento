"use client";

import { useActionState } from "react";
import { initialFormState } from "@/features/auth/form-state";
import { acceptAgencyInvitationAction } from "@/features/agencies/team-actions";

export function AgencyInvitationAccept({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptAgencyInvitationAction, initialFormState);
  return <form action={action}><input type="hidden" name="token" value={token} />
    {state.error ? <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{state.error}</p> : null}
    {state.success ? <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{state.success}</p> : null}
    <button disabled={pending || Boolean(state.success)} className="min-h-11 rounded-full bg-midnight px-6 text-sm font-bold text-white disabled:opacity-60">{pending ? "Accepting..." : "Accept agency invitation"}</button>
  </form>;
}
