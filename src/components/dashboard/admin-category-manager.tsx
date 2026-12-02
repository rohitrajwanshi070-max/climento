"use client";

import { useActionState, useState, useTransition } from "react";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert } from "@/components/auth/form-controls";
import { createCategoryAction, updateCategoryFlagAction } from "@/features/services/category-admin-actions";

type Category = {
  id: string; slug: string; name: string; group: string; description: string | null;
  isActive: boolean; isFeatured: boolean; sortOrder: number; createdAt: Date;
  _count: { services: number; children: number };
};

function FlagToggle({ category, field, label }: { category: Category; field: "isActive" | "isFeatured"; label: string }) {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");
  const current = category[field];
  function toggle() {
    setError("");
    const data = new FormData();
    data.set("categoryId", category.id);
    data.set("field", field);
    data.set("value", String(!current));
    startTransition(async () => {
      try { await updateCategoryFlagAction(data); window.location.reload(); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update category."); }
    });
  }
  return <div>
    <button type="button" disabled={busy} onClick={toggle} aria-pressed={current} className={current ? "rounded-full bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-50" : "rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 disabled:opacity-50"}>
      {busy ? "Saving..." : `${label}: ${current ? "On" : "Off"}`}
    </button>
    {error ? <p role="alert" className="mt-1 text-xs text-red-700">{error}</p> : null}
  </div>;
}

export function AdminCategoryManager({ categories }: { categories: Category[] }) {
  const [state, action, pending] = useActionState(createCategoryAction, initialFormState);
  const groups = [
    { value: "PHOTOGRAPHY", label: "Photography" },
    { value: "VIDEOGRAPHY", label: "Videography" },
    { value: "ADDITIONAL", label: "Additional services" },
  ];
  return <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.5fr)]">
    <section className="h-fit rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
      <p className="text-xs font-extrabold uppercase tracking-wider text-peach-deep">Add category</p>
      <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Expand the service catalogue</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">New categories are created inactive. Activate them only after checking the naming and placement.</p>
      <form action={action} className="mt-5 space-y-4">
        {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
        {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
        <label className="block text-sm font-semibold text-midnight">Category name
          <input name="name" required minLength={2} maxLength={60} className="mt-1 block w-full rounded-lg border border-midnight/15 px-3 py-2.5 text-sm" placeholder="e.g. Wildlife Photography"/>
          {state.fieldErrors?.name ? <span className="mt-1 block text-xs text-red-700">{state.fieldErrors.name}</span> : null}
        </label>
        <label className="block text-sm font-semibold text-midnight">Category group
          <select name="group" required className="mt-1 block w-full rounded-lg border border-midnight/15 px-3 py-2.5 text-sm">{groups.map(group => <option key={group.value} value={group.value}>{group.label}</option>)}</select>
          {state.fieldErrors?.group ? <span className="mt-1 block text-xs text-red-700">{state.fieldErrors.group}</span> : null}
        </label>
        <label className="block text-sm font-semibold text-midnight">Description (optional)
          <textarea name="description" maxLength={300} rows={3} className="mt-1 block w-full rounded-lg border border-midnight/15 px-3 py-2.5 text-sm" placeholder="What kind of creative service belongs here?"/>
          {state.fieldErrors?.description ? <span className="mt-1 block text-xs text-red-700">{state.fieldErrors.description}</span> : null}
        </label>
        <button type="submit" disabled={pending} className="min-h-11 w-full rounded-full bg-midnight px-5 text-sm font-bold text-white disabled:opacity-50">{pending ? "Creating..." : "Create inactive category"}</button>
      </form>
    </section>
    <section className="space-y-4">
      <div><p className="text-xs font-extrabold uppercase tracking-wider text-peach-deep">Database catalogue</p><h2 className="mt-2 font-display text-xl font-extrabold text-midnight">{categories.length} categories</h2></div>
      {categories.map(category => <article key={category.id} className="rounded-2xl border border-midnight/10 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{groups.find(group => group.value === category.group)?.label ?? category.group} · Order {category.sortOrder}</p><h3 className="mt-1 font-bold text-midnight">{category.name}</h3><p className="mt-1 text-xs text-slate-500">/{category.slug} · {category._count.services} service listings · {category._count.children} subcategories</p>{category.description ? <p className="mt-2 text-sm text-slate-600">{category.description}</p> : null}</div><div className="flex flex-wrap gap-2"><FlagToggle category={category} field="isActive" label="Visible"/><FlagToggle category={category} field="isFeatured" label="Featured"/></div></div>
      </article>)}
      {!categories.length ? <div className="rounded-xl border border-dashed border-midnight/20 p-6 text-sm text-slate-600">No database categories found yet. Run the catalogue seed before launch.</div> : null}
    </section>
  </div>;
}
