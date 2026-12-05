"use client";

import { useActionState } from "react";
import {
  changePasswordAction,
  resendVerificationAction,
  signOutOtherDevicesAction,
  updateProfileAction,
  updateCustomerMarketingPreferencesAction,
  requestPhoneVerificationAction,
  confirmPhoneVerificationAction,
} from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, PasswordField, SubmitButton, TextField } from "./form-controls";
import { updateNotificationChannelPreferencesAction } from "@/features/notifications/preferences-actions";

type Props = {
  name: string;
  email: string;
  phone: string | null;
  phoneVerifiedAt: Date | null;
  smsNotificationsEnabled: boolean;
  whatsappNotificationsEnabled: boolean;
  emailVerified: boolean;
  roleLabel: string;
  marketingOptIn?: boolean | null;
};

export function AccountSettings({ name, email, phone, phoneVerifiedAt, smsNotificationsEnabled, whatsappNotificationsEnabled, emailVerified, roleLabel, marketingOptIn }: Props) {
  const [profileState, profileAction] = useActionState(updateProfileAction, initialFormState);
  const [passwordState, passwordAction] = useActionState(changePasswordAction, initialFormState);
  const [verificationState, verificationAction] = useActionState(resendVerificationAction, initialFormState);
  const [sessionsState, sessionsAction] = useActionState(signOutOtherDevicesAction, initialFormState);
  const [marketingState, marketingAction] = useActionState(updateCustomerMarketingPreferencesAction, initialFormState);
  const [phoneRequestState, phoneRequestAction] = useActionState(requestPhoneVerificationAction, initialFormState);
  const [phoneConfirmState, phoneConfirmAction] = useActionState(confirmPhoneVerificationAction, initialFormState);

  return (
    <div className="space-y-7">
      <section className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Personal information</p>
            <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Your profile</h2>
            <p className="mt-2 text-sm text-slate-600">Keep your account details accurate for bookings and support.</p>
          </div>
          <span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-midnight">{roleLabel}</span>
        </div>
        <form action={profileAction} className="mt-6 space-y-5" noValidate>
          {profileState.error ? <FormAlert tone="error">{profileState.error}</FormAlert> : null}
          {profileState.success ? <FormAlert tone="success">{profileState.success}</FormAlert> : null}
          <TextField label="Full name" name="name" autoComplete="name" defaultValue={profileState.values?.name ?? name} error={profileState.fieldErrors?.name} maxLength={80} />
          <TextField label="Email address" name="email-display" type="email" value={email} readOnly hint="Email changes are handled by support to protect account ownership." />
          <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" defaultValue={profileState.values?.phone ?? phone ?? ""} error={profileState.fieldErrors?.phone} />
          <SubmitButton pendingLabel="Saving profile...">Save changes</SubmitButton>
        </form>
      </section>


      <section className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Phone security</p>
        <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Verify your phone number</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Phone verification is required before Climento can send optional booking alerts by SMS or WhatsApp.</p>
        {phoneVerifiedAt ? (
          <p className="mt-4 inline-flex rounded-full bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">Phone verified</p>
        ) : (
          <div className="mt-5 space-y-4">
            {!phone ? <p className="text-sm text-amber-800">Save your phone number above first. Use international format, for example +919876543210.</p> : null}
            <form action={phoneRequestAction} className="space-y-3">
              {phoneRequestState.error ? <FormAlert tone="error">{phoneRequestState.error}</FormAlert> : null}
              {phoneRequestState.success ? <FormAlert tone="success">{phoneRequestState.success}</FormAlert> : null}
              <SubmitButton pendingLabel="Sending code...">Send verification code by SMS</SubmitButton>
            </form>
            <form action={phoneConfirmAction} className="space-y-3">
              {phoneConfirmState.error ? <FormAlert tone="error">{phoneConfirmState.error}</FormAlert> : null}
              {phoneConfirmState.success ? <FormAlert tone="success">{phoneConfirmState.success}</FormAlert> : null}
              <TextField label="6-digit verification code" name="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" error={phoneConfirmState.fieldErrors?.code} />
              <SubmitButton pendingLabel="Verifying phone...">Verify phone number</SubmitButton>
            </form>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Transactional alerts</p>
        <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">SMS and WhatsApp notifications</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">These preferences cover booking and account activity only. Email and in-app notifications remain available. You can opt out at any time.</p>
        <form action={updateNotificationChannelPreferencesAction} className="mt-5 space-y-4">
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" name="smsNotificationsEnabled" defaultChecked={smsNotificationsEnabled} disabled={!phoneVerifiedAt} className="mt-0.5 h-4 w-4 rounded border-midnight/30 accent-midnight" />
            <span>Send me transactional SMS updates.</span>
          </label>
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" name="whatsappNotificationsEnabled" defaultChecked={whatsappNotificationsEnabled} disabled={!phoneVerifiedAt} className="mt-0.5 h-4 w-4 rounded border-midnight/30 accent-midnight" />
            <span>Send me transactional WhatsApp updates.</span>
          </label>
          {!phoneVerifiedAt ? <p className="text-xs text-amber-800">Verify your phone number above before enabling these channels.</p> : null}
          <button type="submit" className="inline-flex min-h-10 items-center rounded-full bg-midnight px-5 text-sm font-bold text-white hover:bg-midnight-raised">Save notification preferences</button>
        </form>
      </section>

      {marketingOptIn !== null && marketingOptIn !== undefined ? (
        <section className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Communication preferences</p>
          <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Product and offer updates</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Choose whether Climento may send occasional product news and offers. Booking and security notifications are not affected.</p>
          <form action={marketingAction} className="mt-5 space-y-4">
            {marketingState.error ? <FormAlert tone="error">{marketingState.error}</FormAlert> : null}
            {marketingState.success ? <FormAlert tone="success">{marketingState.success}</FormAlert> : null}
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input type="checkbox" name="marketingOptIn" defaultChecked={marketingOptIn} className="mt-0.5 h-4 w-4 rounded border-midnight/30 accent-midnight" />
              <span>Send me occasional Climento product updates, useful tips and promotional offers.</span>
            </label>
            <SubmitButton pendingLabel="Saving preferences...">Save communication preferences</SubmitButton>
          </form>
        </section>
      ) : null}

      <section className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Account security</p>
        <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Email verification</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className={emailVerified ? "rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800" : "rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800"}>
            {emailVerified ? "Email verified" : "Email not verified"}
          </span>
          <span className="text-sm text-slate-600">{email}</span>
        </div>
        {!emailVerified ? (
          <form action={verificationAction} className="mt-5 space-y-4">
            {verificationState.error ? <FormAlert tone="error">{verificationState.error}</FormAlert> : null}
            {verificationState.success ? <FormAlert tone="success">{verificationState.success}</FormAlert> : null}
            <SubmitButton pendingLabel="Sending verification link...">Resend verification email</SubmitButton>
          </form>
        ) : null}
      </section>

      <section className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-xl font-extrabold text-midnight">Change password</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Use a unique password. Changing it signs out your other active sessions.</p>
        <form action={passwordAction} className="mt-6 space-y-5" noValidate>
          {passwordState.error ? <FormAlert tone="error">{passwordState.error}</FormAlert> : null}
          {passwordState.success ? <FormAlert tone="success">{passwordState.success}</FormAlert> : null}
          <PasswordField label="Current password" name="currentPassword" autoComplete="current-password" error={passwordState.fieldErrors?.currentPassword} />
          <PasswordField label="New password" name="password" autoComplete="new-password" hint="At least 10 characters, with a letter and a number." error={passwordState.fieldErrors?.password} />
          <PasswordField label="Repeat new password" name="confirmPassword" autoComplete="new-password" error={passwordState.fieldErrors?.confirmPassword} />
          <SubmitButton pendingLabel="Updating password...">Update password</SubmitButton>
        </form>
      </section>

      <section className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-xl font-extrabold text-midnight">Active sessions</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Sign out from every other browser and device while keeping this session active.</p>
        <form action={sessionsAction} className="mt-5 space-y-4">
          {sessionsState.error ? <FormAlert tone="error">{sessionsState.error}</FormAlert> : null}
          {sessionsState.success ? <FormAlert tone="success">{sessionsState.success}</FormAlert> : null}
          <SubmitButton pendingLabel="Signing out other devices...">Sign out other devices</SubmitButton>
        </form>
      </section>
    </div>
  );
}
