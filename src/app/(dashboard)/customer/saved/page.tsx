import Link from "next/link";
import { ArrowLeft, Heart } from "lucide-react";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ProviderCard } from "@/components/search/provider-card";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import { getSavedProviders } from "@/features/customer/favourites";
import { requireRole } from "@/lib/auth/guards";

export default async function SavedProfessionalsPage() {
  const { user } = await requireRole(["CUSTOMER"]);
  const providers = await getSavedProviders(user.id);

  return (
    <DashboardHome
      roleLabel="Customer"
      heading="Saved professionals"
      description="Keep your shortlisted photographers, studios and creative professionals together."
      nextStepTitle="Discover more creative talent"
      nextStepDescription="Explore verified professionals across India and save the ones you want to compare."
      showExploreLink
    >
      <section className="mt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">{providers.length} saved {providers.length === 1 ? "professional" : "professionals"}</p>
          <Link href="/customer" className="inline-flex items-center gap-2 text-sm font-semibold text-midnight hover:text-peach-deep"><ArrowLeft className="h-4 w-4" /> Back to dashboard</Link>
        </div>

        {providers.length >= 2 ? (
          <section aria-labelledby="compare-saved-heading" className="mb-8 overflow-hidden rounded-2xl border border-midnight/10 bg-white">
            <div className="border-b border-midnight/10 px-5 py-4 sm:px-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Shortlist overview</p>
              <h2 id="compare-saved-heading" className="mt-1 font-display text-xl font-extrabold text-midnight">Compare your saved professionals</h2>
              <p className="mt-1 text-sm text-slate-600">Compare public profile details before opening a profile or sending a booking request.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-ivory text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-bold">Professional</th>
                    <th scope="col" className="px-5 py-3 font-bold">Type</th>
                    <th scope="col" className="px-5 py-3 font-bold">Rating</th>
                    <th scope="col" className="px-5 py-3 font-bold">Starting price</th>
                    <th scope="col" className="px-5 py-3 font-bold">Location</th>
                    <th scope="col" className="px-5 py-3 font-bold">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-midnight/10">
                  {providers.map((provider) => (
                    <tr key={provider.id} className="align-top">
                      <th scope="row" className="px-5 py-4 font-semibold text-midnight">{provider.displayName}</th>
                      <td className="px-5 py-4 text-slate-600">{PROVIDER_TYPE_LABELS[provider.type]}</td>
                      <td className="px-5 py-4 text-slate-600">{provider.ratingCount > 0 ? `${provider.ratingAvg.toFixed(1)} / 5 (${provider.ratingCount})` : "New profile"}</td>
                      <td className="px-5 py-4 text-slate-600">{provider.startingPriceLabel ?? "Not listed"}</td>
                      <td className="px-5 py-4 text-slate-600">{provider.locationLabel ?? "Not listed"}</td>
                      <td className="px-5 py-4"><Link href={`/providers/${provider.slug}`} className="font-bold text-peach-deep hover:underline">View profile</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {providers.length ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((provider) => <li key={provider.id}><ProviderCard provider={provider} canSave isSaved /></li>)}
          </ul>
        ) : (
          <div className="rounded-2xl border border-midnight/10 bg-white px-6 py-12 text-center">
            <Heart className="mx-auto h-9 w-9 text-peach-deep" />
            <h2 className="mt-4 font-display text-xl font-bold text-midnight">No saved professionals yet</h2>
            <p className="mt-2 text-sm text-slate-600">When you find someone you like in the marketplace, use the Save button to add them here.</p>
            <Link href="/explore" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-midnight px-5 text-sm font-bold text-white">Explore professionals</Link>
          </div>
        )}
      </section>
    </DashboardHome>
  );
}
