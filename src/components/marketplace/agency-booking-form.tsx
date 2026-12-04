"use client";
import { useActionState } from "react";
import Link from "next/link";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { createAgencyBookingRequestAction } from "@/features/bookings/agency-actions";
type PackageOption = { id: string; name: string; price: string };
type SlotOption = { id: string; startsAt: string; endsAt: string };
function slotLabel(slot: SlotOption) {
  const date = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(slot.startsAt));
  const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return `${date} · ${time.format(new Date(slot.startsAt))}–${time.format(new Date(slot.endsAt))}`;
}
function price(value: string) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value)); }
export function AgencyBookingForm({ serviceId, serviceTitle, packages, slots }: { serviceId: string; serviceTitle: string; packages: PackageOption[]; slots: SlotOption[] }) {
  const [state, action] = useActionState(createAgencyBookingRequestAction, initialFormState);
  if (!packages.length) return null;
  return <div className="mt-6 rounded-xl border border-peach-deep/20 bg-ivory p-4 sm:p-5">
    <h4 className="font-display text-lg font-extrabold text-midnight">Request this agency service</h4>
    <p className="mt-1 text-xs leading-5 text-slate-600">{serviceTitle}</p>
    {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
    {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
    {slots.length ? <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="serviceId" value={serviceId}/>
      <div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-package-${serviceId}`}>Choose a package</label><select id={`agency-package-${serviceId}`} name="packageId" required defaultValue="" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"><option value="" disabled>Select package</option>{packages.map(p=><option key={p.id} value={p.id}>{p.name} — {price(p.price)}</option>)}</select></div>
      <div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-slot-${serviceId}`}>Available date and time</label><select id={`agency-slot-${serviceId}`} name="availabilitySlotId" required defaultValue="" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"><option value="" disabled>Select slot</option>{slots.map(s=><option key={s.id} value={s.id}>{slotLabel(s)}</option>)}</select></div>
      <div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-event-${serviceId}`}>Event / project name</label><input id={`agency-event-${serviceId}`} name="eventName" required minLength={3} maxLength={120} placeholder="e.g. Wedding, engagement or brand film" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"/></div>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-venue-${serviceId}`}>Venue name (optional)</label><input id={`agency-venue-${serviceId}`} name="venueName" maxLength={120} className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"/></div><div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-guests-${serviceId}`}>Guest count (optional)</label><input id={`agency-guests-${serviceId}`} name="guestCount" type="number" min={1} max={100000} className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"/></div></div>
      <div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-address-${serviceId}`}>Venue address (optional)</label><textarea id={`agency-address-${serviceId}`} name="venueAddress" rows={2} maxLength={500} className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-3 py-2 text-sm"/></div>
      <div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-promo-${serviceId}`}>Promotion code (optional)</label><input id={`agency-promo-${serviceId}`} name="promotionCode" maxLength={32} autoCapitalize="characters" placeholder="Enter code" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm uppercase"/></div>\n      <div><label className="text-sm font-semibold text-midnight" htmlFor={`agency-notes-${serviceId}`}>Additional details (optional)</label><textarea id={`agency-notes-${serviceId}`} name="eventNotes" rows={3} maxLength={2000} className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-3 py-2 text-sm"/></div>
      <SubmitButton pendingLabel="Sending request...">Send agency booking request</SubmitButton>
      <p className="text-xs leading-5 text-slate-500">Your request goes to the agency. No payment is collected at this stage.</p>
    </form> : <div className="mt-4 rounded-lg bg-white p-4"><p className="text-sm font-semibold text-midnight">No agency dates available yet.</p><p className="mt-1 text-xs text-slate-600">The agency needs to publish available calendar slots before online booking can be requested.</p></div>}
    <p className="mt-4 text-xs text-slate-500">Already have an account? <Link href="/login" className="font-semibold underline">Sign in</Link> · <Link href="/register" className="font-semibold underline">Create an account</Link></p>
  </div>;
}
