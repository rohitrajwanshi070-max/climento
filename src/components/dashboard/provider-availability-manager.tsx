"use client";

import { useActionState, useState, useTransition } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { createProviderAvailabilityAction, deleteProviderAvailabilityAction } from "@/features/providers/availability-actions";

type Slot = { id: string; startsAt: string; endsAt: string; status: "AVAILABLE" | "BLOCKED" | "BOOKED"; note: string | null };

function dateValue(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(value));
}
function timeValue(value: string) {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

export function ProviderAvailabilityManager({ slots }: { slots: Slot[] }) {
  const [state, action] = useActionState(createProviderAvailabilityAction, initialFormState);
  const [busy, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function remove(formData: FormData) {
    setMessage("");
    startTransition(async () => {
      try {
        await deleteProviderAvailabilityAction(formData);
        window.location.reload();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Unable to remove this calendar entry.");
      }
    });
  }

  return <div className="grid gap-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
    <section className="h-fit rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-display text-xl font-extrabold text-midnight">Add calendar entry</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">Choose one date and a time range. All times are interpreted as India Standard Time (IST).</p>
      {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      {state.fieldErrors ? <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><ul className="list-disc pl-5">{Object.entries(state.fieldErrors).map(([key, value]) => <li key={key}>{value}</li>)}</ul></div> : null}
      <form action={action} className="mt-5 space-y-4">
        <div><label htmlFor="availability-date" className="text-sm font-medium text-midnight">Date</label><input id="availability-date" name="date" type="date" required className="mt-1.5 block h-12 w-full rounded-lg border border-midnight/20 bg-white px-4 text-base text-midnight focus:outline-none focus:ring-2 focus:ring-peach"/></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="availability-start" className="text-sm font-medium text-midnight">Start time</label><input id="availability-start" name="startTime" type="time" required className="mt-1.5 block h-12 w-full rounded-lg border border-midnight/20 bg-white px-3 text-base text-midnight focus:outline-none focus:ring-2 focus:ring-peach"/></div>
          <div><label htmlFor="availability-end" className="text-sm font-medium text-midnight">End time</label><input id="availability-end" name="endTime" type="time" required className="mt-1.5 block h-12 w-full rounded-lg border border-midnight/20 bg-white px-3 text-base text-midnight focus:outline-none focus:ring-2 focus:ring-peach"/></div>
        </div>
        <div>
          <label htmlFor="availability-status" className="text-sm font-medium text-midnight">Calendar status</label>
          <select id="availability-status" name="status" defaultValue="AVAILABLE" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm text-midnight">
            <option value="AVAILABLE">Available for booking</option>
            <option value="BLOCKED">Unavailable / personal time</option>
          </select>
        </div>
        <div>
          <label htmlFor="availability-note" className="text-sm font-medium text-midnight">Note (optional)</label>
          <textarea id="availability-note" name="note" rows={2} maxLength={240} placeholder="For example: Outstation event or personal work" className="mt-1.5 block w-full rounded-lg border border-midnight/20 px-3 py-2 text-sm text-midnight"/>
        </div>
        <SubmitButton pendingLabel="Saving calendar...">Save calendar entry</SubmitButton>
      </form>
    </section>

    <section>
      <div className="mb-4"><h2 className="font-display text-2xl font-extrabold text-midnight">Next 60 days</h2><p className="mt-1 text-sm text-slate-600">{slots.length} calendar entries</p></div>
      {message ? <div className="mb-4"><FormAlert tone="error">{message}</FormAlert></div> : null}
      {slots.length === 0 ? <div className="rounded-2xl border border-dashed border-midnight/20 bg-white px-6 py-12 text-center"><p className="font-semibold text-midnight">Your calendar is empty.</p><p className="mt-2 text-sm text-slate-600">Add available hours or block dates when you cannot accept work.</p></div> :
        <div className="space-y-3">{slots.map((slot) => <article key={slot.id} className="rounded-xl border border-midnight/10 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="font-bold text-midnight">{dateValue(slot.startsAt)}</p><p className="mt-1 text-sm text-slate-600">{timeValue(slot.startsAt)} – {timeValue(slot.endsAt)}</p>{slot.note ? <p className="mt-2 text-xs text-slate-500">{slot.note}</p> : null}</div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${slot.status === "AVAILABLE" ? "bg-emerald-50 text-emerald-700" : slot.status === "BOOKED" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-800"}`}>{slot.status === "AVAILABLE" ? "Available" : slot.status === "BOOKED" ? "Booked" : "Blocked"}</span>
          </div>
          {slot.status !== "BOOKED" ? <form action={remove} className="mt-3 border-t border-midnight/10 pt-3"><input type="hidden" name="id" value={slot.id}/><button disabled={busy} className="text-xs font-semibold text-red-700 underline disabled:opacity-50">Remove entry</button></form> : null}
        </article>)}</div>}
    </section>
  </div>;
}
