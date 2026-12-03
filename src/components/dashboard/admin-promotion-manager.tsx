"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { createPromotionAction, togglePromotionAction } from "@/features/admin/promotion-actions";

type Promotion = {
  id: string; code: string; description: string | null; discountType: "PERCENT" | "FIXED";
  value: string; maxDiscount: string | null; minBookingAmount: string | null;
  startsAt: Date | null; endsAt: Date | null; usageLimit: number | null; usedCount: number; isActive: boolean;
};

function inr(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

export function AdminPromotionManager({ promotions }: { promotions: Promotion[] }) {
  const [state, action] = useActionState(createPromotionAction, initialFormState);
  return (
    <div className="mt-8 space-y-8">
      <form action={action} className="grid gap-5 rounded-3xl border border-midnight/10 bg-white p-6 shadow-sm sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2"><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Campaign setup</p><h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Create a booking promotion</h2><p className="mt-1 text-sm text-slate-600">Codes are validated again during checkout. Creating a campaign does not change existing bookings.</p></div>
        <label className="text-sm font-bold text-midnight">Promotion code<input name="code" required minLength={3} maxLength={32} placeholder="WELCOME10" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3 font-medium uppercase" /></label>
        <label className="text-sm font-bold text-midnight">Discount type<select name="discountType" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3"><option value="PERCENT">Percentage</option><option value="FIXED">Fixed INR amount</option></select></label>
        <label className="text-sm font-bold text-midnight">Discount value<input name="value" type="number" min="0.01" step="0.01" required className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="text-sm font-bold text-midnight">Maximum discount (INR, optional)<input name="maxDiscount" type="number" min="0.01" step="0.01" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="text-sm font-bold text-midnight">Minimum booking value (INR)<input name="minBookingAmount" type="number" min="0" step="0.01" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="text-sm font-bold text-midnight">Total usage limit<input name="usageLimit" type="number" min="1" step="1" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="text-sm font-bold text-midnight">Starts at (optional)<input name="startsAt" type="datetime-local" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="text-sm font-bold text-midnight">Ends at (optional)<input name="endsAt" type="datetime-local" className="mt-2 min-h-11 w-full rounded-xl border border-midnight/15 px-3" /></label>
        <label className="text-sm font-bold text-midnight sm:col-span-2">Internal/customer description<textarea name="description" maxLength={240} rows={2} className="mt-2 w-full rounded-xl border border-midnight/15 px-3 py-2" /></label>
        {state.error ? <div className="sm:col-span-2"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
        {state.success ? <div className="sm:col-span-2"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
        <div className="sm:col-span-2"><SubmitButton pendingLabel="Creating promotion...">Create promotion</SubmitButton></div>
      </form>
      <section className="overflow-hidden rounded-3xl border border-midnight/10 bg-white">
        <div className="border-b border-midnight/10 px-6 py-5"><h2 className="font-display text-xl font-extrabold text-midnight">Promotion campaigns</h2><p className="mt-1 text-sm text-slate-600">{promotions.length} most recently created campaigns</p></div>
        {promotions.length ? <div className="divide-y divide-midnight/10">{promotions.map((item) => <article key={item.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold tracking-wide text-midnight">{item.code}</h3><span className={item.isActive ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800" : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600"}>{item.isActive ? "Active" : "Paused"}</span></div><p className="mt-1 text-sm text-slate-700">{item.discountType === "PERCENT" ? `${item.value}% off` : `${inr(item.value)} off`}{item.maxDiscount ? ` · max ${inr(item.maxDiscount)}` : ""}{item.minBookingAmount ? ` · min booking ${inr(item.minBookingAmount)}` : ""}</p><p className="mt-1 text-xs text-slate-500">{item.description || "No description"} · Used {item.usedCount}{item.usageLimit ? ` / ${item.usageLimit}` : ""}</p><p className="mt-1 text-xs text-slate-500">{item.startsAt ? new Date(item.startsAt).toLocaleString("en-IN") : "No start date"} — {item.endsAt ? new Date(item.endsAt).toLocaleString("en-IN") : "No end date"}</p></div><form action={togglePromotionAction}><input type="hidden" name="promotionId" value={item.id} /><button className="min-h-10 rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory" type="submit">{item.isActive ? "Pause campaign" : "Activate campaign"}</button></form></article>)}</div> : <p className="px-6 py-12 text-center text-sm text-slate-500">No promotions created yet.</p>}
      </section>
    </div>
  );
}
