"use client";

import { useActionState, useState, useTransition } from "react";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import {
  archiveProviderServiceAction, createProviderPackageAction, createProviderPackageAddOnAction,
  createProviderServiceAction, deactivateProviderAddOnAction, deactivateProviderPackageAction,
  toggleProviderServicePublishedAction,
} from "@/features/providers/service-catalog-actions";

type Category = { id: string; name: string; group: string };
type AddOn = { id: string; name: string; description: string | null; price: string };
type Package = {
  id: string; tier: "BASIC" | "STANDARD" | "PREMIUM" | "CUSTOM"; name: string; description: string | null;
  price: string; durationHours: string | null; deliveryDays: number | null; photographers: number; videographers: number;
  editedPhotos: number | null; videosDelivered: number | null; albums: number; inclusions: string[]; isActive: boolean; addOns: AddOn[];
};
type Service = {
  id: string; title: string; slug: string; summary: string | null; description: string | null; status: string; rejectionReason: string | null; tags: string[];
  startingPrice: string | null; category: { name: string }; packages: Package[];
};

function FieldErrors({ errors }: { errors?: Record<string, string> }) {
  if (!errors || Object.keys(errors).length === 0) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"><ul className="list-disc space-y-1 pl-5">{Object.entries(errors).map(([field, message]) => <li key={field}>{message}</li>)}</ul></div>;
}

function rupees(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount) ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount) : value;
}

function ServiceCreator({ categories }: { categories: Category[] }) {
  const [state, action] = useActionState(createProviderServiceAction, initialFormState);
  return <form action={action} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-6">
    <h2 className="font-display text-xl font-extrabold text-midnight">Create a service</h2>
    <p className="mt-1 text-sm leading-6 text-slate-600">Example: Wedding Photography, Cinematography, Drone Coverage or Video Editing.</p>
    {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
    {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
    <FieldErrors errors={state.fieldErrors}/>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="service-category" className="text-sm font-medium text-midnight">Category</label>
        <select id="service-category" name="categoryId" required defaultValue="" className="mt-1.5 block h-12 w-full rounded-lg border border-midnight/20 bg-white px-4 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-peach">
          <option value="" disabled>Select a category</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        {state.fieldErrors?.categoryId ? <p className="mt-1 text-sm text-red-700">{state.fieldErrors.categoryId}</p> : null}
      </div>
      <TextField label="Service title" name="title" required maxLength={100} placeholder="Wedding Photography"/>
      <div className="sm:col-span-2"><TextField label="Short summary" name="summary" required maxLength={240} placeholder="Cinematic wedding photography with a personal storytelling approach." error={state.fieldErrors?.summary}/></div>
      <div className="sm:col-span-2">
        <label htmlFor="service-description" className="text-sm font-medium text-midnight">Full description</label>
        <textarea id="service-description" name="description" rows={4} maxLength={4000} placeholder="Explain your approach, what customers can expect and how you work." className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-4 py-3 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-peach"/>
        {state.fieldErrors?.description ? <p className="mt-1 text-sm text-red-700">{state.fieldErrors.description}</p> : null}
      </div>
      <TextField label="Search tags (comma separated)" name="tags" maxLength={300} placeholder="wedding, candid, cinematic, outdoor"/>
    </div>
    <div className="mt-5 max-w-xs"><SubmitButton pendingLabel="Saving service...">Save as draft</SubmitButton></div>
  </form>;
}

function PackageCreator({ serviceId }: { serviceId: string }) {
  const [state, action] = useActionState(createProviderPackageAction, initialFormState);
  return <details className="mt-4 rounded-xl border border-dashed border-midnight/20 p-4">
    <summary className="cursor-pointer text-sm font-bold text-midnight">Add a package</summary>
    <form action={action} className="mt-4 space-y-4">
      <input type="hidden" name="serviceId" value={serviceId}/>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <FieldErrors errors={state.fieldErrors}/>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="text-sm font-medium text-midnight" htmlFor={`tier-${serviceId}`}>Package tier</label><select id={`tier-${serviceId}`} name="tier" defaultValue="BASIC" className="mt-1.5 block h-11 w-full rounded-lg border border-midnight/20 bg-white px-3 text-sm"><option value="BASIC">Basic</option><option value="STANDARD">Standard</option><option value="PREMIUM">Premium</option><option value="CUSTOM">Custom</option></select></div>
        <TextField label="Package name" name="name" required placeholder="Classic Wedding"/>
        <TextField label="Price (₹)" name="price" required inputMode="decimal" placeholder="25000"/>
        <TextField label="Coverage duration (hours)" name="durationHours" inputMode="decimal" placeholder="8"/>
        <TextField label="Delivery time (days)" name="deliveryDays" inputMode="numeric" placeholder="30"/>
        <TextField label="Photographers" name="photographers" inputMode="numeric" defaultValue="1"/>
        <TextField label="Videographers" name="videographers" inputMode="numeric" defaultValue="0"/>
        <TextField label="Edited photos" name="editedPhotos" inputMode="numeric" placeholder="300"/>
        <TextField label="Videos delivered" name="videosDelivered" inputMode="numeric" placeholder="1"/>
        <TextField label="Albums" name="albums" inputMode="numeric" defaultValue="0"/>
      </div>
      <div><label htmlFor={`package-desc-${serviceId}`} className="text-sm font-medium text-midnight">Package description</label><textarea id={`package-desc-${serviceId}`} name="description" rows={2} className="mt-1.5 block w-full rounded-lg border border-midnight/20 px-3 py-2 text-sm" placeholder="Describe the package."/></div>
      <div><label htmlFor={`package-inclusions-${serviceId}`} className="text-sm font-medium text-midnight">What is included (one item per line)</label><textarea id={`package-inclusions-${serviceId}`} name="inclusions" rows={3} className="mt-1.5 block w-full rounded-lg border border-midnight/20 px-3 py-2 text-sm" placeholder={"Pre-wedding consultation\nCandid photography\nOnline gallery"} /></div>
      <div className="max-w-xs"><SubmitButton pendingLabel="Adding package...">Add package</SubmitButton></div>
    </form>
  </details>;
}

function AddOnCreator({ packageId }: { packageId: string }) {
  const [state, action] = useActionState(createProviderPackageAddOnAction, initialFormState);
  return <details className="mt-3">
    <summary className="cursor-pointer text-xs font-semibold text-midnight underline underline-offset-4">Add an extra / add-on</summary>
    <form action={action} className="mt-3 grid gap-3 rounded-lg bg-ivory p-3 sm:grid-cols-2">
      <input type="hidden" name="packageId" value={packageId}/>
      {state.error ? <div className="sm:col-span-2"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="sm:col-span-2"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      {state.fieldErrors ? <div className="sm:col-span-2"><FieldErrors errors={state.fieldErrors}/></div> : null}
      <TextField label="Extra service" name="name" required placeholder="Drone coverage"/>
      <TextField label="Extra price (₹)" name="price" required inputMode="decimal" placeholder="5000"/>
      <div className="sm:col-span-2"><TextField label="Description (optional)" name="description" placeholder="Additional aerial video coverage"/></div>
      <div className="sm:col-span-2 max-w-xs"><SubmitButton pendingLabel="Adding...">Add extra</SubmitButton></div>
    </form>
  </details>;
}

export function ProviderServiceCatalog({ categories, services }: { categories: Category[]; services: Service[] }) {
  const [busy, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  function run(formData: FormData, action: (data: FormData) => Promise<void>, success: string) {
    setMessage("");
    startTransition(async () => {
      try { await action(formData); setMessage(success); window.location.reload(); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again."); }
    });
  }

  return <div className="space-y-7">
    <ServiceCreator categories={categories}/>
    {message ? <FormAlert tone="error">{message}</FormAlert> : null}
    <section>
      <div className="mb-4"><h2 className="font-display text-2xl font-extrabold text-midnight">Your services</h2><p className="mt-1 text-sm text-slate-600">{services.length} service listings</p></div>
      {services.length === 0 ? <div className="rounded-2xl border border-dashed border-midnight/20 bg-white px-6 py-12 text-center"><p className="font-semibold text-midnight">No services added yet.</p><p className="mt-2 text-sm text-slate-600">Create your first service above, then add its packages and pricing.</p></div> :
      <div className="space-y-5">
        {services.map((service) => <article key={service.id} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{service.category.name}</p><h3 className="mt-1 font-display text-xl font-extrabold text-midnight">{service.title}</h3><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{service.summary || "No summary added."}</p><p className="mt-2 text-xs text-slate-500">{service.tags.length ? service.tags.join(" · ") : "No search tags added"}{service.startingPrice ? ` · Starting at ${rupees(service.startingPrice)}` : ""}</p></div>
            <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${service.status === "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : service.status === "ARCHIVED" ? "bg-slate-100 text-slate-600" : service.status === "REJECTED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{service.status === "PUBLISHED" ? "Published" : service.status === "PENDING_REVIEW" ? "Awaiting review" : service.status === "REJECTED" ? "Changes requested" : service.status === "ARCHIVED" ? "Archived" : "Draft"}</span>
          </div>
          {service.description ? <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-600">{service.description}</p> : null}{service.status === "REJECTED" && service.rejectionReason ? <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"><strong>Moderation feedback:</strong> {service.rejectionReason}</p> : null}
          <div className="mt-5 border-t border-midnight/10 pt-4">
            <div className="flex items-center justify-between gap-3"><h4 className="font-bold text-midnight">Packages ({service.packages.filter((item) => item.isActive).length} active)</h4></div>
            {service.packages.filter((item) => item.isActive).map((item) => <div key={item.id} className="mt-3 rounded-xl bg-ivory p-4">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{item.tier}</p><h5 className="mt-1 font-bold text-midnight">{item.name}</h5><p className="mt-1 text-lg font-extrabold text-midnight">{rupees(item.price)}</p></div><form action={(fd) => run(fd, deactivateProviderPackageAction, "Package archived.")}><input type="hidden" name="id" value={item.id}/><button disabled={busy} className="text-xs font-semibold text-red-700 underline">Archive package</button></form></div>
              {item.description ? <p className="mt-2 text-sm text-slate-600">{item.description}</p> : null}
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">{item.durationHours ? <span>{item.durationHours} hours coverage</span> : null}{item.deliveryDays ? <span>{item.deliveryDays} days delivery</span> : null}{item.photographers ? <span>{item.photographers} photographers</span> : null}{item.videographers ? <span>{item.videographers} videographers</span> : null}{item.editedPhotos !== null ? <span>{item.editedPhotos} edited photos</span> : null}{item.videosDelivered !== null ? <span>{item.videosDelivered} videos</span> : null}{item.albums ? <span>{item.albums} albums</span> : null}</div>
              {item.inclusions.length ? <ul className="mt-3 grid gap-1 text-sm text-slate-700 sm:grid-cols-2">{item.inclusions.map((line) => <li key={line}>✓ {line}</li>)}</ul> : null}
              {item.addOns.map((extra) => <div key={extra.id} className="mt-2 flex items-center justify-between gap-3 border-t border-midnight/10 pt-2 text-xs"><span><strong>{extra.name}</strong>{extra.description ? ` — ${extra.description}` : ""}</span><span className="font-bold">{rupees(extra.price)}</span><form action={(fd) => run(fd, deactivateProviderAddOnAction, "Extra archived.")}><input type="hidden" name="id" value={extra.id}/><button disabled={busy} className="text-red-700 underline">Remove</button></form></div>)}
              <AddOnCreator packageId={item.id}/>
            </div>)}
            <PackageCreator serviceId={service.id}/>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 border-t border-midnight/10 pt-4">
            <form action={(fd) => run(fd, toggleProviderServicePublishedAction, service.status === "PUBLISHED" ? "Service moved to draft." : "Listing submitted for moderation.")}><input type="hidden" name="id" value={service.id}/><input type="hidden" name="publish" value={String(service.status !== "PUBLISHED")}/><button disabled={busy || service.status === "ARCHIVED" || service.status === "PENDING_REVIEW"} className="rounded-full bg-midnight px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{service.status === "PUBLISHED" ? "Move to draft" : service.status === "PENDING_REVIEW" ? "Awaiting review" : "Submit for review"}</button></form>
            {service.status !== "ARCHIVED" ? <form action={(fd) => run(fd, archiveProviderServiceAction, "Service archived.")}><input type="hidden" name="id" value={service.id}/><button disabled={busy} className="rounded-full border border-red-200 px-5 py-2.5 text-xs font-semibold text-red-700 disabled:opacity-50">Archive service</button></form> : null}
          </div>
        </article>)}
      </div>}
    </section>
  </div>;
}
