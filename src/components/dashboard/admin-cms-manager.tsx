"use client";

import { useState, useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { saveCmsPageAction } from "@/features/admin/cms-actions";

type CmsPage = { id: string; slug: string; title: string; body: string; seoTitle: string | null; seoDescription: string | null; status: "DRAFT" | "PUBLISHED"; updatedAt: Date };

export function AdminCmsManager({ pages }: { pages: CmsPage[] }) {
  const [selected, setSelected] = useState<CmsPage | null>(null);
  const [state, action] = useActionState(saveCmsPageAction, initialFormState);
  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="rounded-3xl border border-midnight/10 bg-white p-6">
        <div className="flex items-center justify-between gap-3"><h2 className="font-display text-xl font-extrabold text-midnight">Content pages</h2><button type="button" onClick={() => setSelected(null)} className="rounded-full bg-midnight px-4 py-2 text-sm font-bold text-white">New page</button></div>
        <div className="mt-5 space-y-2">{pages.map((page) => <button type="button" key={page.id} onClick={() => setSelected(page)} className={`w-full rounded-xl border p-4 text-left transition ${selected?.id === page.id ? "border-peach-deep bg-peach/10" : "border-midnight/10 hover:bg-ivory"}`}><span className="flex flex-wrap items-center justify-between gap-2 font-bold text-midnight">{page.title}<span className="text-xs font-semibold text-slate-500">{page.status}</span></span><span className="mt-1 block text-xs text-slate-500">/{page.slug}</span></button>)}
          {!pages.length ? <p className="py-8 text-center text-sm text-slate-500">No CMS pages yet.</p> : null}
        </div>
      </section>
      <form action={action} className="space-y-4 rounded-3xl border border-midnight/10 bg-white p-6">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Content studio</p><h2 className="mt-2 font-display text-xl font-extrabold text-midnight">{selected ? "Edit content page" : "Create content page"}</h2><p className="mt-1 text-xs leading-5 text-slate-500">Body supports Markdown. Drafts remain unpublished.</p></div>
        {selected ? <input type="hidden" name="pageId" value={selected.id} /> : null}
        <label className="block text-sm font-bold text-midnight">Page title<input name="title" required maxLength={120} defaultValue={selected?.title ?? ""} key={selected?.id ?? "new-title"} className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="block text-sm font-bold text-midnight">URL slug<input name="slug" required maxLength={80} defaultValue={selected?.slug ?? ""} key={selected?.id ?? "new-slug"} placeholder="about-climento" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="block text-sm font-bold text-midnight">Page content (Markdown)<textarea name="body" required maxLength={50000} rows={12} defaultValue={selected?.body ?? ""} key={selected?.id ?? "new-body"} className="mt-2 w-full rounded-xl border border-midnight/15 px-3 py-3 font-mono text-sm" /></label>
        <label className="block text-sm font-bold text-midnight">SEO title<input name="seoTitle" maxLength={70} defaultValue={selected?.seoTitle ?? ""} key={selected?.id ?? "new-seo-title"} className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="block text-sm font-bold text-midnight">SEO description<textarea name="seoDescription" maxLength={170} rows={2} defaultValue={selected?.seoDescription ?? ""} key={selected?.id ?? "new-seo-description"} className="mt-2 w-full rounded-xl border border-midnight/15 px-3 py-2" /></label>
        <label className="block text-sm font-bold text-midnight">Publication status<select name="status" defaultValue={selected?.status ?? "DRAFT"} key={selected?.id ?? "new-status"} className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3"><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option></select></label>
        {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}{state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
        <SubmitButton pendingLabel="Saving page...">Save content page</SubmitButton>
      </form>
    </div>
  );
}
