"use client";

import { useActionState } from "react";
import { updateProviderProfileAction } from "@/features/providers/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/form-controls";

export interface ProviderProfileFormValues {
  displayName: string;
  headline: string | null;
  bio: string | null;
  experienceYears: number;
  websiteUrl: string | null;
  contactPhone: string | null;
}

export function ProviderProfileForm({ profile }: { profile: ProviderProfileFormValues }) {
  const [state, formAction] = useActionState(updateProviderProfileAction, initialFormState);
  const value = (key: keyof ProviderProfileFormValues, fallback: string) => state.values?.[key] ?? String(profile[key] ?? fallback);

  return (
    <form action={formAction} className="space-y-5">
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Professional / studio name" name="displayName" required maxLength={80} defaultValue={value("displayName", "")} error={state.fieldErrors?.displayName} />
        <TextField label="Professional headline" name="headline" maxLength={120} defaultValue={value("headline", "")} hint="Example: Wedding photographer & filmmaker" error={state.fieldErrors?.headline} />
        <TextField label="Years of experience" name="experienceYears" type="text" inputMode="numeric" required defaultValue={value("experienceYears", "0")} error={state.fieldErrors?.experienceYears} />
        <TextField label="Public contact number" name="contactPhone" type="tel" defaultValue={value("contactPhone", "")} hint="Optional. Use your 10-digit Indian mobile number." error={state.fieldErrors?.contactPhone} />
        <div className="sm:col-span-2">
          <TextField label="Website / portfolio link" name="websiteUrl" type="text" defaultValue={value("websiteUrl", "")} placeholder="https://example.com" error={state.fieldErrors?.websiteUrl} />
        </div>
      </div>

      <div>
        <label htmlFor="provider-bio" className="text-sm font-medium text-midnight">About your work</label>
        <textarea id="provider-bio" name="bio" rows={6} maxLength={2000} defaultValue={value("bio", "")} placeholder="Tell customers about your style, experience, team and the kind of events you cover." aria-invalid={state.fieldErrors?.bio ? true : undefined} className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-4 py-3 text-base text-midnight placeholder:text-slate-400 focus:border-midnight focus:outline-none focus:ring-2 focus:ring-peach" />
        <p className="mt-1.5 text-xs text-slate-500">Up to 2,000 characters. Do not include private account passwords or sensitive information.</p>
        {state.fieldErrors?.bio ? <p role="alert" className="mt-1 text-sm text-red-700">{state.fieldErrors.bio}</p> : null}
      </div>

      <div className="border-t border-midnight/10 pt-5">
        <SubmitButton pendingLabel="Saving profile...">Save professional profile</SubmitButton>
      </div>
    </form>
  );
}
