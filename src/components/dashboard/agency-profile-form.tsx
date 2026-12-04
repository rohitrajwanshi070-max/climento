"use client";

import { useActionState } from "react";
import { updateAgencyProfileAction } from "@/features/agencies/actions";
import { initialFormState } from "@/features/auth/form-state";

type AgencyProfile = {
  name: string; tagline: string | null; description: string | null; websiteUrl: string | null;
  contactEmail: string | null; contactPhone: string | null; addressLine: string | null;
};

function Field({ label, name, value, error, type = "text" }: {
  label: string; name: string; value: string; error?: string; type?: string;
}) {
  return <label className="block"><span className="text-sm font-semibold text-slate-700">{label}</span>
    <input name={name} type={type} defaultValue={value} aria-invalid={Boolean(error)}
      className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 bg-white px-3 text-sm text-midnight outline-none transition focus:border-peach-deep focus:ring-2 focus:ring-peach/40" />
    {error ? <span className="mt-1 block text-xs text-rose-700">{error}</span> : null}
  </label>;
}

export function AgencyProfileForm({ profile }: { profile: AgencyProfile }) {
  const [state, formAction, pending] = useActionState(updateAgencyProfileAction, initialFormState);
  const errors = state.fieldErrors ?? {};
  return <form action={formAction} className="space-y-5">
    {state.error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{state.error}</p> : null}
    {state.success ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{state.success}</p> : null}
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Agency / studio name" name="name" value={profile.name} error={errors.name} />
      <Field label="Tagline" name="tagline" value={profile.tagline ?? ""} error={errors.tagline} />
      <Field label="Public contact email" name="contactEmail" type="email" value={profile.contactEmail ?? ""} error={errors.contactEmail} />
      <Field label="Public contact phone" name="contactPhone" type="tel" value={profile.contactPhone ?? ""} error={errors.contactPhone} />
      <Field label="Website URL" name="websiteUrl" type="url" value={profile.websiteUrl ?? ""} error={errors.websiteUrl} />
      <Field label="Studio address" name="addressLine" value={profile.addressLine ?? ""} error={errors.addressLine} />
    </div>
    <label className="block"><span className="text-sm font-semibold text-slate-700">About your agency</span>
      <textarea name="description" rows={5} defaultValue={profile.description ?? ""}
        className="mt-2 w-full rounded-xl border border-midnight/15 bg-white p-3 text-sm text-midnight outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/40" />
      {errors.description ? <span className="mt-1 block text-xs text-rose-700">{errors.description}</span> : null}
    </label>
    <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center justify-center rounded-full bg-midnight px-6 text-sm font-bold text-white transition hover:bg-midnight-raised disabled:cursor-wait disabled:opacity-60">
      {pending ? "Saving..." : "Save agency profile"}
    </button>
  </form>;
}
