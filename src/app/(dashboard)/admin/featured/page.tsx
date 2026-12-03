import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { toggleFeaturedListingAction } from "@/features/admin/featured-actions";

export const dynamic = "force-dynamic";

export default async function AdminFeaturedPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [providers, agencies] = await Promise.all([
    prisma.provider.findMany({
      where: { isActive: true, verificationStatus: "VERIFIED", user: { status: "ACTIVE" } },
      orderBy: [{ isFeatured: "desc" }, { ratingAvg: "desc" }, { ratingCount: "desc" }],
      take: 100,
      select: { id: true, displayName: true, slug: true, type: true, ratingAvg: true, ratingCount: true, isFeatured: true, baseDistrict: { select: { name: true, state: { select: { name: true } } } } },
    }),
    prisma.agency.findMany({
      where: { isActive: true, verificationStatus: "VERIFIED" },
      orderBy: [{ isFeatured: "desc" }, { ratingAvg: "desc" }, { ratingCount: "desc" }],
      take: 100,
      select: { id: true, name: true, slug: true, ratingAvg: true, ratingCount: true, isFeatured: true, baseDistrict: { select: { name: true, state: { select: { name: true } } } } },
    }),
  ]);

  return (
    <DashboardHome roleLabel="Administrator" heading="Featured marketplace listings" description="Choose which verified, active professionals and agencies receive featured placement in marketplace discovery." nextStepTitle="Fair and transparent promotion" nextStepDescription="Only active, verified listings can be featured. Every change is recorded in the admin audit log.">
      <div className="mt-8 grid gap-8 xl:grid-cols-2">
        <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-7">
          <h2 className="font-display text-xl font-extrabold text-midnight">Professionals ({providers.length})</h2>
          <ul className="mt-5 divide-y divide-midnight/10">
            {providers.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
                <div className="min-w-0">
                  <p className="font-bold text-midnight">{item.displayName}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.type.replaceAll("_", " ")} · {item.baseDistrict ? `${item.baseDistrict.name}, ${item.baseDistrict.state.name}` : "Location not listed"} · {item.ratingCount ? `${item.ratingAvg.toString()} / 5` : "No reviews yet"}</p>
                  <Link href={`/providers/${item.slug}`} className="mt-1 inline-flex text-xs font-semibold text-peach-deep hover:underline">Open public profile</Link>
                </div>
                <form action={toggleFeaturedListingAction}>
                  <input type="hidden" name="targetType" value="provider" />
                  <input type="hidden" name="targetId" value={item.id} />
                  <button className={item.isFeatured ? "rounded-full bg-peach/20 px-4 py-2 text-xs font-bold text-midnight" : "rounded-full border border-midnight/20 px-4 py-2 text-xs font-bold text-midnight"}>{item.isFeatured ? "Remove featured" : "Feature listing"}</button>
                </form>
              </li>
            ))}
            {!providers.length ? <li className="py-8 text-sm text-slate-500">No eligible verified professionals yet.</li> : null}
          </ul>
        </section>
        <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-7">
          <h2 className="font-display text-xl font-extrabold text-midnight">Agencies ({agencies.length})</h2>
          <ul className="mt-5 divide-y divide-midnight/10">
            {agencies.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
                <div className="min-w-0">
                  <p className="font-bold text-midnight">{item.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.baseDistrict ? `${item.baseDistrict.name}, ${item.baseDistrict.state.name}` : "Location not listed"} · {item.ratingCount ? `${item.ratingAvg.toString()} / 5` : "No reviews yet"}</p>
                  <Link href={`/agencies/${item.slug}`} className="mt-1 inline-flex text-xs font-semibold text-peach-deep hover:underline">Open public profile</Link>
                </div>
                <form action={toggleFeaturedListingAction}>
                  <input type="hidden" name="targetType" value="agency" />
                  <input type="hidden" name="targetId" value={item.id} />
                  <button className={item.isFeatured ? "rounded-full bg-peach/20 px-4 py-2 text-xs font-bold text-midnight" : "rounded-full border border-midnight/20 px-4 py-2 text-xs font-bold text-midnight"}>{item.isFeatured ? "Remove featured" : "Feature listing"}</button>
                </form>
              </li>
            ))}
            {!agencies.length ? <li className="py-8 text-sm text-slate-500">No eligible verified agencies yet.</li> : null}
          </ul>
        </section>
      </div>
    </DashboardHome>
  );
}
