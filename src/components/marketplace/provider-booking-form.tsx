"use client";

import { useActionState } from "react";
import Link from "next/link";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { createBookingRequestAction } from "@/features/bookings/actions";

type PackageOption = { id: string; name: string; price: string };
type SlotOption = { id: string; startsAt: string; endsAt: string };

function formatSlot(slot: SlotOption) {
  const date = new Intl.DateTimeFormat("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
  }).format(new Date(slot.startsAt));
  const time = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
  });
  return `${date} · ${time.format(new Date(slot.startsAt))}–${time.format(new Date(slot.endsAt))}`;
}

function formatPrice(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

export function ProviderBookingForm({
  serviceId,
  serviceTitle,
  packages,
  slots,
}: {
  serviceId: string;
  serviceTitle: string;
  packages: PackageOption[];
  slots: SlotOption[];
}) {
  const [state, action] = useActionState(createBookingRequestAction, initialFormState);

  if (!packages.length) return null;

  return (
    <div className="mt-6 rounded-xl border border-peach-deep/20 bg-ivory p-4 sm:p-5">
      <h4 className="font-display text-lg font-extrabold text-midnight">Request this service</h4>
      <p className="mt-1 text-xs leading-5 text-slate-600">{serviceTitle}</p>
      {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      {slots.length ? (
        <form action={action} className="mt-4 space-y-3">
          <input type="hidden" name="serviceId" value={serviceId} />
          <div>
            <label htmlFor={`booking-package-${serviceId}`} className="text-sm font-semibold text-midnight">Choose a package</label>
            <select id={`booking-package-${serviceId}`} name="packageId" required defaultValue="" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm text-midnight">
              <option value="" disabled>Select package</option>
              {packages.map((item) => <option key={item.id} value={item.id}>{item.name} — {formatPrice(item.price)}</option>)}
            </select>
            {state.fieldErrors?.packageId ? <p className="mt-1 text-xs text-red-700">{state.fieldErrors.packageId}</p> : null}
          </div>
          <div>
            <label htmlFor={`booking-slot-${serviceId}`} className="text-sm font-semibold text-midnight">Available date and time</label>
            <select id={`booking-slot-${serviceId}`} name="availabilitySlotId" required defaultValue="" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm text-midnight">
              <option value="" disabled>Select an available slot</option>
              {slots.map((slot) => <option key={slot.id} value={slot.id}>{formatSlot(slot)}</option>)}
            </select>
            {state.fieldErrors?.availabilitySlotId ? <p className="mt-1 text-xs text-red-700">{state.fieldErrors.availabilitySlotId}</p> : null}
          </div>
          <div>
            <label htmlFor={`booking-event-${serviceId}`} className="text-sm font-semibold text-midnight">Event / project name</label>
            <input id={`booking-event-${serviceId}`} name="eventName" required minLength={3} maxLength={120} placeholder="e.g. Wedding, engagement or brand film" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm" />
            {state.fieldErrors?.eventName ? <p className="mt-1 text-xs text-red-700">{state.fieldErrors.eventName}</p> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`booking-venue-${serviceId}`} className="text-sm font-semibold text-midnight">Venue name (optional)</label>
              <input id={`booking-venue-${serviceId}`} name="venueName" maxLength={120} placeholder="Venue / hotel / location" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm" />
            </div>
            <div>
              <label htmlFor={`booking-guests-${serviceId}`} className="text-sm font-semibold text-midnight">Guest count (optional)</label>
              <input id={`booking-guests-${serviceId}`} name="guestCount" type="number" min={1} max={100000} placeholder="e.g. 250" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm" />
              {state.fieldErrors?.guestCount ? <p className="mt-1 text-xs text-red-700">{state.fieldErrors.guestCount}</p> : null}
            </div>
          </div>
          <div>
            <label htmlFor={`booking-address-${serviceId}`} className="text-sm font-semibold text-midnight">Venue address (optional)</label>
            <textarea id={`booking-address-${serviceId}`} name="venueAddress" rows={2} maxLength={500} placeholder="Share the event location or area." className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor={`booking-promo-${serviceId}`} className="text-sm font-semibold text-midnight">Promotion code (optional)</label>
            <input id={`booking-promo-${serviceId}`} name="promotionCode" maxLength={32} autoCapitalize="characters" placeholder="Enter code" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm uppercase" />
          </div>
          <div>
            <label htmlFor={`booking-notes-${serviceId}`} className="text-sm font-semibold text-midnight">Additional details (optional)</label>
            <textarea id={`booking-notes-${serviceId}`} name="eventNotes" rows={3} maxLength={2000} placeholder="Tell the professional about your requirements." className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-3 py-2 text-sm" />
          </div>
          <SubmitButton pendingLabel="Sending request...">Send booking request</SubmitButton>
          <p className="text-xs leading-5 text-slate-500">Your request will be sent to the professional. No payment is collected at this stage. You can track the request in your customer dashboard.</p>
        </form>
      ) : (
        <div className="mt-4 rounded-lg bg-white p-4">
          <p className="text-sm font-semibold text-midnight">No available dates listed right now.</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">Please check again later or explore another professional.</p>
        </div>
      )}
      <p className="mt-4 text-xs text-slate-500">Already have an account? <Link href="/login" className="font-semibold text-midnight underline underline-offset-2">Sign in</Link> · New to Climento? <Link href="/register" className="font-semibold text-midnight underline underline-offset-2">Create an account</Link></p>
    </div>
  );
}
