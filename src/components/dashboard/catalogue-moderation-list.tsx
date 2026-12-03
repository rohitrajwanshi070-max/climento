"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { FormAlert } from "@/components/auth/form-controls";
import { moderateCatalogueServiceAction } from "@/features/providers/catalogue-moderation-actions";

type Listing = {
  id: string; title: string; slug: string; summary: string | null; description: string | null; tags: string[];
  createdAt: Date; updatedAt: Date; category: { name: string; group: string };
  provider: { id: string; displayName: string; slug: string; userId: string; verificationStatus: string } | null;
  agency: { id: string; name: string; slug: string; ownerId: string; verificationStatus: string } | null;
  packages: { id: string; name: string; tier: string; price: unknown; durationHours: unknown; deliveryDays: number | null; inclusions: string[] }[];
};

function formatPrice(value: unknown) {
  const amount = Number(String(value));
  return Number.isFinite(amount) ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount) : "Price unavailable";
}

function ListingDecision({ listing, decision }: { listing: Listing; decision: "APPROVE" | "REJECT" }) {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  function submit() {
    setError("");
    const data = new FormData();
    data.set("serviceId", listing.id);
    data.set("decision", decision);
    data.set("note", note);
    startTransition(async () => {
      try {
        await moderateCatalogueServiceAction(data);
        window.location.reload();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to save this decision.");
      }
    });
  }
  return <div className="mt-4">
    {decision === "REJECT" ? <label className="mb-2 block text-xs font-semibold text-slate-600">Reason for rejection (required)
      <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border border-midnight/15 px-3 py-2 text-sm" placeholder="Explain what the professional needs to correct."/>
    </label> : null}
    {error ? <div className="mb-3"><FormAlert tone="error">{error}</FormAlert></div> : null}
    <button type="button" disabled={busy || (decision === "REJECT" && note.trim().length < 5)} onClick={submit} className={decision === "APPROVE" ? "inline-flex min-h-10 items-center gap-2 rounded-full bg-midnight px-4 text-xs font-bold text-white disabled:opacity-50" : "inline-flex min-h-10 items-center gap-2 rounded-full border border-red-200 px-4 text-xs font-bold text-red-700 disabled:opacity-50"}>
      {decision === "APPROVE" ? <Check className="h-4 w-4"/> : <X className="h-4 w-4"/>}
      {busy ? "Saving..." : decision === "APPROVE" ? "Approve & publish" : "Reject listing"}
    </button>
  </div>;
}

export function CatalogueModerationList({ listings }: { listings: Listing[] }) {
  if (!listings.length) return <section className="mt-8 rounded-2xl border border-midnight/10 bg-white p-8"><h2 className="font-bold text-midnight">No listings waiting for review</h2><p className="mt-2 text-sm text-slate-600">New professional and agency services submitted for publication will appear here.</p></section>;
  return <div className="mt-8 space-y-5">
    {listings.map((listing) => <article key={listing.id} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{listing.category.group} · {listing.category.name}</p><h2 className="mt-2 font-display text-xl font-extrabold text-midnight">{listing.title}</h2><p className="mt-2 text-sm text-slate-600">{listing.summary || "No summary provided."}</p></div><span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">Pending review</span></div>
      {listing.description ? <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{listing.description}</p> : null}
      {listing.tags.length ? <p className="mt-3 text-xs text-slate-500">Tags: {listing.tags.join(" · ")}</p> : null}
      <div className="mt-4 rounded-xl bg-ivory p-4 text-sm"><p><strong>Submitted by:</strong> {listing.provider?.displayName ?? listing.agency?.name ?? "Unknown account"}</p><p className="mt-1"><strong>Account verification:</strong> {listing.provider?.verificationStatus ?? listing.agency?.verificationStatus ?? "Unknown"}</p><p className="mt-1"><strong>Submitted:</strong> {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(listing.createdAt)}</p></div>
      <div className="mt-4"><h3 className="text-sm font-bold text-midnight">Active packages ({listing.packages.length})</h3>
        {listing.packages.length ? <div className="mt-2 grid gap-2 sm:grid-cols-2">{listing.packages.map((item) => <div key={item.id} className="rounded-xl border border-midnight/10 p-3 text-sm"><p className="font-bold text-midnight">{item.name} · {item.tier}</p><p className="mt-1 font-semibold">{formatPrice(item.price)}</p><p className="mt-1 text-xs text-slate-500">{item.durationHours ? `${String(item.durationHours)} hours` : "Duration not specified"}{item.deliveryDays ? ` · ${item.deliveryDays} days delivery` : ""}</p>{item.inclusions.length ? <p className="mt-2 text-xs text-slate-600">{item.inclusions.slice(0, 8).join(" · ")}</p> : null}</div>)}</div> : <p className="mt-2 text-sm text-red-700">No active package. This listing cannot be approved yet.</p>}
      </div>
      <div className="mt-5 flex flex-wrap items-start gap-3 border-t border-midnight/10 pt-4"><ListingDecision listing={listing} decision="APPROVE"/><div className="min-w-[220px] flex-1"><ListingDecision listing={listing} decision="REJECT"/></div></div>
    </article>)}
  </div>;
}
