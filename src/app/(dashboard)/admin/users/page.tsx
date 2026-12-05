import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminUsers } from "@/features/admin/user-management";
import { updateManagedUserStatusAction } from "@/features/admin/user-management-actions";
import { requireRole } from "@/lib/auth/guards";

type SearchParams = Promise<{ q?: string; page?: string }>;

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const requestedPage = Number.parseInt(params.page ?? "1", 10) || 1;
  const result = await getAdminUsers(query, requestedPage);
  const { users, total, page, pageCount } = result;

  return (
    <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading="User management" description="Find customer and professional accounts, review their activity and manage account access." nextStepTitle="Account access controls" nextStepDescription="Suspending an account revokes its active sessions. Privileged administrator accounts are intentionally excluded.">
      <div className="mt-6">
        <Link href="/admin" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to administration</Link>
      </div>
      <form method="get" className="mt-6 flex flex-col gap-3 rounded-2xl border border-midnight/10 bg-white p-4 sm:flex-row">
        <label className="sr-only" htmlFor="user-search">Search users</label>
        <input id="user-search" name="q" defaultValue={query} placeholder="Search name, email, phone or business…" className="min-h-11 min-w-0 flex-1 rounded-xl border border-midnight/15 px-4 text-sm text-midnight outline-none focus:border-peach-deep" />
        <button className="min-h-11 rounded-full bg-midnight px-6 text-sm font-bold text-white hover:bg-midnight-raised" type="submit">Search accounts</button>
        {query ? <Link href="/admin/users" className="inline-flex min-h-11 items-center justify-center rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight">Clear</Link> : null}
      </form>
      <p className="mt-4 text-sm text-slate-500">Showing {users.length ? (page - 1) * result.pageSize + 1 : 0}–{(page - 1) * result.pageSize + users.length} of {total.toLocaleString("en-IN")} matching accounts.</p>
      <div className="mt-5 space-y-4">
        {users.length ? users.map((item) => {
          const business = item.provider?.displayName ?? item.ownedAgencies[0]?.name;
          return (
            <article key={item.id} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_8px_28px_rgba(16,28,44,0.035)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-midnight">{item.name}</h2>
                  <p className="mt-1 break-all text-sm text-slate-600">{item.email}{item.phone ? " · " + item.phone : ""}</p>
                  <p className="mt-2 text-xs font-bold uppercase tracking-wide text-peach-deep">{item.role.replaceAll("_", " ")}</p>
                  {business ? <p className="mt-1 text-sm text-slate-700">{business}</p> : null}
                </div>
                <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${item.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : item.status === "SUSPENDED" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{item.status.replaceAll("_", " ")}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-500 sm:grid-cols-3">
                <p>Joined <strong className="block pt-1 text-slate-700">{item.createdAt.toLocaleDateString("en-IN")}</strong></p>
                <p>Last login <strong className="block pt-1 text-slate-700">{item.lastLoginAt?.toLocaleDateString("en-IN") ?? "Never"}</strong></p>
                <p>Sessions on record <strong className="block pt-1 text-slate-700">{item._count.sessions}</strong></p>
              </div>
              {item.status !== "DELETED" ? (
                <form action={updateManagedUserStatusAction} className="mt-5 flex flex-col gap-3 border-t border-midnight/10 pt-4 sm:flex-row sm:items-end">
                  <input type="hidden" name="userId" value={item.id} />
                  <input type="hidden" name="nextStatus" value={item.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"} />
                  <input type="hidden" name="expectedStatus" value={item.status} />
                  <div className="min-w-0 flex-1">
                    <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor={`reason-${item.id}`}>Reason (required, audit logged)</label>
                    <input id={`reason-${item.id}`} name="reason" required minLength={8} maxLength={500} placeholder={item.status === "SUSPENDED" ? "Reason for restoring account access" : "Reason for account suspension"} className="min-h-10 w-full rounded-lg border border-midnight/15 px-3 text-sm text-midnight" />
                  </div>
                  <button type="submit" className={`min-h-10 rounded-full px-5 text-sm font-bold ${item.status === "SUSPENDED" ? "bg-emerald-700 text-white hover:bg-emerald-800" : "border border-rose-200 text-rose-700 hover:bg-rose-50"}`}>{item.status === "SUSPENDED" ? "Reactivate account" : "Suspend account"}</button>
                </form>
              ) : null}
            </article>
          );
        }) : <div className="rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No matching customer or professional accounts were found.</div>}
      </div>
      {pageCount > 1 ? (
        <nav aria-label="User management pages" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-midnight/10 bg-white p-4">
          <p className="text-sm text-slate-600">Page {page} of {pageCount}</p>
          <div className="flex gap-2">
            {page > 1 ? <Link href={{ pathname: "/admin/users", query: { ...(query ? { q: query } : {}), page: String(page - 1) } }} className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Previous</Link> : null}
            {page < pageCount ? <Link href={{ pathname: "/admin/users", query: { ...(query ? { q: query } : {}), page: String(page + 1) } }} className="inline-flex min-h-10 items-center rounded-full bg-midnight px-4 text-sm font-bold text-white hover:bg-midnight-raised">Next</Link> : null}
          </div>
        </nav>
      ) : null}
    </DashboardHome>
  );
}
