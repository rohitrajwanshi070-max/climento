"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { cancelPartnerBookingAction } from "@/features/bookings/partner-cancellation-actions";

export function PartnerBookingCancellationForm({ bookingId, status, canManage = true }: { bookingId: string; status: string; canManage?: boolean }) {
  const [state, action] = useActionState(cancelPartnerBookingAction, initialFormState);
  if (status !== "ACCEPTED") return null;
  return (
    <details className="mt-4 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
      <summary className="cursor-pointer text-sm font-bold text-rose-800">Cancel accepted booking</summary>
      <p className="mt-2 text-xs leading-5 text-rose-800">Only future unpaid bookings can be cancelled here. If any payment is recorded or processing, contact Climento support for a manual gateway/refund review.</p>
      {canManage ? <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="bookingId" value={bookingId} />
        {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
        {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
        <label className="block text-xs font-bold text-slate-700" htmlFor={"partner-cancel-" + bookingId}>Reason for cancellation</label>
        <textarea id={"partner-cancel-" + bookingId} name="reason" required minLength={10} maxLength={500} rows={3} className="w-full rounded-lg border border-rose-200 bg-white p-3 text-sm text-midnight" placeholder="Explain why this booking cannot be fulfilled." />
        {state.fieldErrors?.reason ? <p role="alert" className="text-xs text-rose-700">{state.fieldErrors.reason}</p> : null}
        <SubmitButton pendingLabel="Cancelling booking...">Confirm cancellation</SubmitButton>
      </form> : <p className="mt-3 text-xs text-slate-600">Ask your agency owner or a member with booking-management permission to cancel this booking.</p>}
    </details>
  );
}
