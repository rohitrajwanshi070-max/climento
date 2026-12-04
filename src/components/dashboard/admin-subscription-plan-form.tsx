"use client";

import { useActionState } from "react";
import { createSubscriptionPlanAction } from "@/features/admin/subscription-plan-actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/form-controls";

export function PlanCreateForm() {
  const [state, action] = useActionState(createSubscriptionPlanAction, initialFormState);
  return (
    <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-7">
      <h2 className="font-display text-xl font-extrabold text-midnight">Create a plan</h2>
      <p className="mt-1 text-sm text-slate-600">Define a plan for future billing. No payment is collected here.</p>
      <form action={action} className="mt-5 grid gap-4 sm:grid-cols-2">
        {state.error ? <div className="sm:col-span-2"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
        {state.success ? <div className="sm:col-span-2"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
        <TextField label="Plan code" name="code" placeholder="STARTER" maxLength={32} />
        <TextField label="Plan name" name="name" placeholder="Starter" maxLength={80} />
        <TextField label="Monthly price (INR)" name="priceMonthly" type="number" placeholder="0" />
        <TextField label="Yearly price (INR, optional)" name="priceYearly" type="number" placeholder="Optional" />
        <TextField label="Commission override % (optional)" name="commissionRateOverride" type="number" placeholder="Optional" />
        <TextField label="Short description" name="description" placeholder="Who this plan is for" maxLength={240} />
        <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Features (one per line)<textarea name="features" rows={4} maxLength={2000} className="mt-2 w-full rounded-xl border border-midnight/15 bg-white px-4 py-3 text-sm font-normal outline-none focus:border-peach-deep" placeholder={"Priority support\nMore portfolio slots\nAdvanced insights"} /></label>
        <div className="sm:col-span-2"><SubmitButton pendingLabel="Creating plan...">Create subscription plan</SubmitButton></div>
      </form>
    </section>
  );
}
