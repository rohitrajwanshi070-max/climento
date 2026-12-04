"use client";
import { useActionState, useState, useTransition } from "react";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { archiveAgencyServiceAction, createAgencyPackageAction, createAgencyServiceAction, submitAgencyServiceAction } from "@/features/agencies/service-catalog-actions";

type Category = { id: string; name: string; group: string };
type Service = { id: string; title: string; summary: string | null; description: string | null; status: string; rejectionReason: string | null; tags: string[]; startingPrice: unknown; category: { name: string }; packages: { id: string; tier: string; name: string; price: unknown; isActive: boolean }[] };
function Creator({ categories }: { categories: Category[] }) {
 const [state, action] = useActionState(createAgencyServiceAction, initialFormState);
 return <form action={action} className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
  <h2 className="font-display text-xl font-extrabold text-midnight">Create agency service</h2>
  {state.error ? <div className="mt-3"><FormAlert tone="error">{state.error}</FormAlert></div> : null}{state.success ? <div className="mt-3"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
  <div className="mt-4 grid gap-3 sm:grid-cols-2">
   <div><label className="text-sm font-medium text-midnight" htmlFor="agency-service-category">Category</label><select id="agency-service-category" name="categoryId" required defaultValue="" className="mt-1 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"><option value="" disabled>Select category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
   <TextField label="Service title" name="title" required placeholder="Wedding Photography"/>
   <div className="sm:col-span-2"><TextField label="Short summary" name="summary" required placeholder="Describe the service in a sentence."/></div>
   <div className="sm:col-span-2"><TextField label="Search tags (comma separated)" name="tags" placeholder="wedding, candid, cinematic"/></div>
   <div className="sm:col-span-2"><label htmlFor="agency-service-description" className="text-sm font-medium text-midnight">Description</label><textarea id="agency-service-description" name="description" rows={3} maxLength={4000} className="mt-1 block w-full rounded-lg border border-midnight/20 px-3 py-2 text-sm"/></div>
  </div><div className="mt-4 max-w-xs"><SubmitButton>Save as draft</SubmitButton></div>
 </form>;
}
function PackageCreator({ serviceId }: { serviceId: string }) {
 const [state, action] = useActionState(createAgencyPackageAction, initialFormState);
 return <details className="mt-3 rounded-xl border border-dashed border-midnight/20 p-4"><summary className="cursor-pointer text-sm font-bold text-midnight">Add package</summary><form action={action} className="mt-4 space-y-3">
  <input type="hidden" name="serviceId" value={serviceId}/>{state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}{state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
  <div className="grid gap-3 sm:grid-cols-2">
   <div><label className="text-sm font-medium" htmlFor={`agency-tier-${serviceId}`}>Tier</label><select id={`agency-tier-${serviceId}`} name="tier" className="mt-1 h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"><option value="BASIC">Basic</option><option value="STANDARD">Standard</option><option value="PREMIUM">Premium</option><option value="CUSTOM">Custom</option></select></div>
   <TextField label="Package name" name="name" required placeholder="Classic Wedding"/>
   <TextField label="Price (₹)" name="price" required placeholder="25000" inputMode="decimal"/>
   <TextField label="Coverage hours" name="durationHours" placeholder="8" inputMode="decimal"/>
   <TextField label="Delivery days" name="deliveryDays" placeholder="30" inputMode="numeric"/>
   <TextField label="Photographers" name="photographers" defaultValue="1" inputMode="numeric"/>
   <TextField label="Videographers" name="videographers" defaultValue="1" inputMode="numeric"/>
   <TextField label="Edited photos" name="editedPhotos" placeholder="300" inputMode="numeric"/>
   <TextField label="Videos delivered" name="videosDelivered" placeholder="1" inputMode="numeric"/>
   <TextField label="Albums" name="albums" defaultValue="0" inputMode="numeric"/>
  </div><div><label className="text-sm font-medium" htmlFor={`agency-inclusions-${serviceId}`}>What&apos;s included (one per line)</label><textarea id={`agency-inclusions-${serviceId}`} name="inclusions" rows={3} className="mt-1 w-full rounded-lg border border-midnight/20 px-3 py-2 text-sm"/></div><SubmitButton>Add package</SubmitButton>
 </form></details>;
}
export function AgencyServiceCatalog({ categories, services }: { categories: Category[]; services: Service[] }) {
 const [busy, startTransition] = useTransition(); const [error, setError] = useState("");
 function run(data: FormData, action: (data: FormData)=>Promise<void>) { setError(""); startTransition(async()=>{ try { await action(data); window.location.reload(); } catch(e) { setError(e instanceof Error ? e.message : "Unable to update service."); } }); }
 return <div className="space-y-7"><Creator categories={categories}/>{error ? <FormAlert tone="error">{error}</FormAlert> : null}
 <section><h2 className="font-display text-2xl font-extrabold text-midnight">Your agency listings</h2><p className="mt-1 text-sm text-slate-600">{services.length} services</p>
 {services.length===0 ? <p className="mt-4 rounded-2xl border border-dashed border-midnight/20 bg-white p-8 text-center text-sm text-slate-600">No services yet. Create your first listing above.</p> : <div className="mt-4 space-y-4">{services.map(s=><article key={s.id} className="rounded-2xl border border-midnight/10 bg-white p-5">
  <p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{s.category.name}</p><div className="mt-1 flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-xl font-extrabold text-midnight">{s.title}</h3><span className="rounded-full bg-ivory px-3 py-1 text-xs font-bold">{s.status.replaceAll("_"," ")}</span></div><p className="mt-2 text-sm text-slate-600">{s.summary}</p>{s.status==="REJECTED" && s.rejectionReason ? <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Review feedback: {s.rejectionReason}</p> : null}
  <div className="mt-4 space-y-2">{s.packages.filter(p=>p.isActive).map(p=><div key={p.id} className="flex justify-between rounded-lg bg-ivory p-3 text-sm"><span>{p.tier} · {p.name}</span><strong>₹{String(p.price)}</strong></div>)}</div><PackageCreator serviceId={s.id}/>
  <div className="mt-4 flex flex-wrap gap-3"><form action={fd=>run(fd,submitAgencyServiceAction)}><input type="hidden" name="id" value={s.id}/><input type="hidden" name="submit" value={String(s.status!=="PUBLISHED")}/><button disabled={busy || s.status==="ARCHIVED" || s.status==="PENDING_REVIEW"} className="rounded-full bg-midnight px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{s.status==="PUBLISHED"?"Move to draft":s.status==="PENDING_REVIEW"?"Awaiting review":"Submit for review"}</button></form>{s.status!=="ARCHIVED" ? <form action={fd=>run(fd,archiveAgencyServiceAction)}><input type="hidden" name="id" value={s.id}/><button disabled={busy} className="rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-700">Archive</button></form> : null}</div>
 </article>)}</div>}</section></div>;
}
