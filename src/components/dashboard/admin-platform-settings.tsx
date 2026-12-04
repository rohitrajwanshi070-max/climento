"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { updatePlatformSettingsAction } from "@/features/admin/platform-settings-actions";

export function AdminPlatformSettings({ commissionPercent, depositPercent }: {
  commissionPercent: string;
  depositPercent: string;
}) {
  const [state, action] = useActionState(updatePlatformSettingsAction, initialFormState);
  return (
    <form action={action} className="mt-8 max-w-3xl space-y-6 rounded-3xl border border-midnight/10 bg-white p-6 shadow-[0_16px_50px_rgba(16,28,44,0.06)] sm:p-8">
      <div>
        <label htmlFor="commissionPercent" className="block text-sm font-bold text-midnight">Default Climento commission (%)</label>
        <p className="mt-1 text-xs leading-5 text-slate-500">Applied to new bookings when a professional has no individual commission override.</p>
        <div className="mt-3 flex items-center gap-3">
          <input id="commissionPercent" name="commissionPercent" type="number" min="0" max="100" step="0.01" required defaultValue={commissionPercent} className="min-h-12 w-40 rounded-xl border border-midnight/15 bg-white px-4 text-lg font-bold text-midnight outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/30" />
          <span className="font-bold text-midnight">%</span>
        </div>
        {state.fieldErrors?.commissionPercent ? <p className="mt-2 text-xs text-rose-700">{state.fieldErrors.commissionPercent}</p> : null}
      </div>

      <div className="border-t border-midnight/10 pt-6">
        <label htmlFor="depositPercent" className="block text-sm font-bold text-midnight">Default customer deposit (%)</label>
        <p className="mt-1 text-xs leading-5 text-slate-500">The booking deposit customers must pay after a professional accepts a request.</p>
        <div className="mt-3 flex items-center gap-3">
          <input id="depositPercent" name="depositPercent" type="number" min="0.01" max="100" step="0.01" required defaultValue={depositPercent} className="min-h-12 w-40 rounded-xl border border-midnight/15 bg-white px-4 text-lg font-bold text-midnight outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/30" />
          <span className="font-bold text-midnight">%</span>
        </div>
        {state.fieldErrors?.depositPercent ? <p className="mt-2 text-xs text-rose-700">{state.fieldErrors.depositPercent}</p> : null}
      </div>

      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <div className="border-t border-midnight/10 pt-5">
        <p className="mb-4 text-xs leading-5 text-slate-500">Security: only Super Admin can change these values. Every update is recorded in the audit log. Existing bookings keep their saved commission and deposit amounts.</p>
        <SubmitButton pendingLabel="Saving settings...">Save platform settings</SubmitButton>
      </div>
    </form>
  );
}
