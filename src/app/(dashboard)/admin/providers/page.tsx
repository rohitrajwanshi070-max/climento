import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminProviders } from "@/features/admin/provider-management";
import { updateManagedProviderListingAction } from "@/features/admin/provider-management-actions";
import { requireRole } from "@/lib/auth/guards";

type SearchParams = Promise<{ q?: string; page?: string }>;

export default async function AdminProvidersPage({ searchParams }: { searchParams: SearchParams }) {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const requestedPage = Number.parseInt(params.page ?? "1", 10) || 1;
  const result = await getAdminProviders(query, requestedPage);
  const { providers, total, page, pageCount } = result;
  return (
    <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading="Professional management" description="Review individual professional accounts, verification state, marketplace activity and listing access." nextStepTitle="Listing safety" nextStepDescription="Deactivating a listing removes it from marketplace discovery and prevents new booking acceptance. It does not delete bookings or financial records.">
      <div className="mt-6"><Link href="/admin" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to administration</Link></div>
      <form method="get" className="mt-6 flex flex-col gap-3 rounded-2xl border border-midnight/10 bg-white p-4 sm:flex-row"><label htmlFor="provider-search" className="sr-only">Search professionals</label><input id="provider-search" name="q" defaultValue={query} placeholder="Search name, business, slug or email…" className="min-h-11 min-w-0 flex-1 rounded-xl border border-midnight/15 px-4 text-sm text-midnight"/><button className="min-h-11 rounded-full bg-midnight px-6 text-sm font-bold text-white" type="submit">Search</button></form>
      <p className="mt-4 text-sm text-slate-500">Showing {providers.length ? (page - 1) * result.pageSize + 1 : 0}–{(page - 1) * result.pageSize + providers.length} of {total.toLocaleString("en-IN")} matching professional profiles.</p>
      <div className="mt-5 space-y-4">{providers.length ? providers.map((provider) => <article key={provider.id} className="rounded-2xl border border-midnight/10 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-lg font-extrabold text-midnight">{provider.displayName}</h2><p className="mt-1 text-sm text-slate-600">{provider.user.name} · {provider.user.email}</p><p className="mt-1 text-xs font-bold uppercase tracking-wide text-peach-deep">{provider.type.replaceAll("_", " ")} · {provider.verificationStatus}</p></div><span className={provider.isActive ? "rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700" : "rounded-full bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"}>{provider.isActive ? "Listing active" : "Listing inactive"}</span></div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-500 sm:grid-cols-4"><p>Services<strong className="block pt-1 text-slate-700">{provider._count.services}</strong></p><p>Portfolio items<strong className="block pt-1 text-slate-700">{provider._count.portfolios}</strong></p><p>Bookings<strong className="block pt-1 text-slate-700">{provider._count.bookings}</strong></p><p>Completed bookings<strong className="block pt-1 text-slate-700">{provider.completedBookings}</strong></p></div>
        <form action={updateManagedProviderListingAction} className="mt-5 flex flex-col gap-3 border-t border-midnight/10 pt-4 sm:flex-row sm:items-end"><input type="hidden" name="providerId" value={provider.id}/><input type="hidden" name="nextActive" value={provider.isActive ? "false" : "true"}/><input type="hidden" name="expectedActive" value={String(provider.isActive)}/><div className="min-w-0 flex-1"><label htmlFor={"provider-reason-" + provider.id} className="mb-1 block text-xs font-bold text-slate-600">Reason (required, audit logged)</label><input id={"provider-reason-" + provider.id} name="reason" required minLength={8} maxLength={500} placeholder="Reason for listing access change" className="min-h-10 w-full rounded-lg border border-midnight/15 px-3 text-sm text-midnight"/></div><button type="submit" className={provider.isActive ? "min-h-10 rounded-full border border-rose-200 px-5 text-sm font-bold text-rose-700 hover:bg-rose-50" : "min-h-10 rounded-full bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800"}>{provider.isActive ? "Deactivate listing" : "Reactivate listing"}</button></form>
      </article>) : <div className="rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No professional profiles found.</div>}</div>
    </DashboardHome>
  );
}
