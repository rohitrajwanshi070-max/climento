"use client";
import { useActionState, useState, useTransition } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { createAgencyAvailabilityAction, deleteAgencyAvailabilityAction } from "@/features/bookings/agency-availability-actions";
type Slot = { id: string; startsAt: string; endsAt: string; status: "AVAILABLE" | "BLOCKED" | "BOOKED"; note: string | null };
const dateText=(v:string)=>new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(v));
const timeText=(v:string)=>new Intl.DateTimeFormat("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"}).format(new Date(v));
export function AgencyAvailabilityManager({slots}:{slots:Slot[]}) {
 const [state,action]=useActionState(createAgencyAvailabilityAction,initialFormState);
 const [busy,startTransition]=useTransition(); const [message,setMessage]=useState("");
 function remove(data:FormData){setMessage("");startTransition(async()=>{try{await deleteAgencyAvailabilityAction(data);window.location.reload();}catch(e){setMessage(e instanceof Error?e.message:"Unable to remove this slot.");}});}
 return <div className="grid gap-7 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
  <section className="h-fit rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6"><h2 className="font-display text-xl font-extrabold text-midnight">Add agency availability</h2><p className="mt-1 text-sm leading-6 text-slate-600">These slots are offered by the agency as a whole. All times use IST.</p>
   {state.error?<div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div>:null}{state.success?<div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div>:null}
   <form action={action} className="mt-5 space-y-4"><div><label className="text-sm font-medium" htmlFor="agency-cal-date">Date</label><input id="agency-cal-date" name="date" type="date" required className="mt-1.5 block h-12 w-full rounded-lg border border-midnight/20 px-4"/></div>
    <div className="grid grid-cols-2 gap-3"><div><label className="text-sm font-medium" htmlFor="agency-cal-start">Start time</label><input id="agency-cal-start" name="startTime" type="time" required className="mt-1.5 block h-12 w-full rounded-lg border border-midnight/20 px-3"/></div><div><label className="text-sm font-medium" htmlFor="agency-cal-end">End time</label><input id="agency-cal-end" name="endTime" type="time" required className="mt-1.5 block h-12 w-full rounded-lg border border-midnight/20 px-3"/></div></div>
    <div><label className="text-sm font-medium" htmlFor="agency-cal-status">Status</label><select id="agency-cal-status" name="status" defaultValue="AVAILABLE" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 px-3"><option value="AVAILABLE">Available for customer booking</option><option value="BLOCKED">Unavailable / blocked</option></select></div>
    <div><label className="text-sm font-medium" htmlFor="agency-cal-note">Note (optional)</label><textarea id="agency-cal-note" name="note" rows={2} maxLength={240} className="mt-1.5 block w-full rounded-lg border border-midnight/20 px-3 py-2"/></div><SubmitButton pendingLabel="Saving...">Save availability</SubmitButton>
   </form>
  </section>
  <section><h2 className="font-display text-2xl font-extrabold text-midnight">Next 60 days</h2><p className="mt-1 text-sm text-slate-600">{slots.length} calendar entries</p>{message?<div className="mt-3"><FormAlert tone="error">{message}</FormAlert></div>:null}
   {slots.length===0?<div className="mt-4 rounded-2xl border border-dashed border-midnight/20 bg-white px-6 py-10 text-center text-sm text-slate-600">No agency availability added yet.</div>:<div className="mt-4 space-y-3">{slots.map(s=><article key={s.id} className="rounded-xl border border-midnight/10 bg-white p-4"><div className="flex flex-wrap justify-between gap-3"><div><p className="font-bold text-midnight">{dateText(s.startsAt)}</p><p className="mt-1 text-sm text-slate-600">{timeText(s.startsAt)} – {timeText(s.endsAt)}</p>{s.note?<p className="mt-2 text-xs text-slate-500">{s.note}</p>:null}</div><span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold">{s.status}</span></div>{s.status!=="BOOKED"?<form action={remove} className="mt-3 border-t border-midnight/10 pt-3"><input type="hidden" name="id" value={s.id}/><button disabled={busy} className="text-xs font-semibold text-red-700 underline">Remove entry</button></form>:null}</article>)}</div>}
  </section>
 </div>;
}
