import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminAgencies } from "@/features/admin/agency-management";
import { updateManagedAgencyStatusAction } from "@/features/admin/agency-management-actions";
import { requireRole } from "@/lib/auth/guards";

type SearchParams = Promise<{ q?: string; page?: string }>;

export default async function AdminAgenciesPage({ searchParams }: { searchParams: SearchParams }) {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const requestedPage = Number.parseInt(params.page ?? "1", 10) || 1;
  const result = await getAdminAgencies(query, requestedPage);
  const { agencies, total, page, pageCount } = result;
  return (
    <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading="Agency management" description="Review agency owners, verification, team size and marketplace activity." nextStepTitle="Agency listing controls" nextStepDescription="Deactivation hides an agency from discovery and prevents new booking acceptance. Existing bookings and financial records are retained. Verification remains a separate review process.">
      <div className="mt-6"><Link href="/admin" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to administration</Link></div>
      <form method="get" className="mt-6 flex flex-col gap-3 rounded-2xl border border-midnight/10 bg-white p-4 sm:flex-row">
        <label htmlFor="agency-search" className="sr-only">Search agencies</label>
        <input id="agency-search" name="q" defaultValue={query} placeholder="Search agency, slug, owner or email…" className="min-h-11 min-w-0 flex-1 rounded-xl border border-midnight/15 px-4 text-sm text-midnight"/>
        <button className="min-h-11 rounded-full bg-midnight px-6 text-sm font-bold text-white" type="submit">Search agencies</button>
        {query ? <Link href="/admin/agencies" className="inline-flex min-h-11 items-center justify-center rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight">Clear</Link> : null}
      </form>
      <p className="mt-4 text-sm text-slate-500">Showing {agencies.length ? (page - 1) * result.pageSize + 1 : 0}–{(page - 1) * result.pageSize + agencies.length} of {total.toLocaleString("en-IN")} agencies.</p>
      <div className="mt-5 space-y-4">
        {agencies.length ? agencies.map((agency) => (
          <article key={agency.id} className="rounded-2xl border border-midnight/10 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-midnight">{agency.name}</h2>
              <p className="mt-1 break-all text-sm text-slate-600">Owner: {agency.owner.name} · {agency.owner.email}</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-peach-deep">Verification: {agency.verificationStatus} · Slug: {agency.slug}</p>
              {agency.contactEmail ? <p className="mt-1 text-xs text-slate-500">Agency contact: {agency.contactEmail}{agency.contactPhone ? " · " + agency.contactPhone : ""}</p> : null}
            </div><span className={agency.isActive ? "rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700" : "rounded-full bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"}>{agency.isActive ? "Listing active" : "Listing inactive"}</span></div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-500 sm:grid-cols-4"><p>Team members<strong className="block pt-1 text-slate-700">{agency._count.members}</strong></p><p>Services<strong className="block pt-1 text-slate-700">{agency._count.services}</strong></p><p>Bookings<strong className="block pt-1 text-slate-700">{agency._count.bookings}</strong></p><p>Completed<strong className="block pt-1 text-slate-700">{agency.completedBookings}</strong></p></div>
            <p className="mt-3 text-xs text-slate-500">Owner account: {agency.owner.status} · Joined {agency.createdAt.toLocaleDateString("en-IN")} · Rating {Number(agency.ratingAvg).toFixed(2)}</p>
            <form action={updateManagedAgencyStatusAction} className="mt-5 flex flex-col gap-3 border-t border-midnight/10 pt-4 sm:flex-row sm:items-end">
              <input type="hidden" name="agencyId" value={agency.id}/><input type="hidden" name="nextActive" value={agency.isActive ? "false" : "true"}/><input type="hidden" name="expectedActive" value={String(agency.isActive)}/>
              <div className="min-w-0 flex-1"><label htmlFor={"agency-reason-" + agency.id} className="mb-1 block text-xs font-bold text-slate-600">Reason (required, audit logged)</label><input id={"agency-reason-" + agency.id} name="reason" required minLength={8} maxLength={500} placeholder="Reason for agency listing access change" className="min-h-10 w-full rounded-lg border border-midnight/15 px-3 text-sm text-midnight"/></div>
              <button type="submit" className={agency.isActive ? "min-h-10 rounded-full border border-rose-200 px-5 text-sm font-bold text-rose-700 hover:bg-rose-50" : "min-h-10 rounded-full bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800"}>{agency.isActive ? "Deactivate agency" : "Reactivate agency"}</button>
            </form>
          </article>
        )) : <div className="rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No matching agencies found.</div>}
      </div>
      {pageCount > 1 ? <nav aria-label="Agency management pages" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-midnight/10 bg-white p-4"><p className="text-sm text-slate-600">Page {page} of {pageCount}</p><div className="flex gap-2">{page > 1 ? <Link href={{ pathname: "/admin/agencies", query: { ...(query ? { q: query } : {}), page: String(page - 1) } }} className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight">Previous</Link> : null}{page < pageCount ? <Link href={{ pathname: "/admin/agencies", query: { ...(query ? { q: query } : {}), page: String(page + 1) } }} className="inline-flex min-h-10 items-center rounded-full bg-midnight px-4 text-sm font-bold text-white">Next</Link> : null}</div></nav> : null}
    </DashboardHome>
  );
}
