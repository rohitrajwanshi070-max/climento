import Link from "next/link";
import { ArrowLeft, Heart, Building2, Star, MapPin } from "lucide-react";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ProviderCard } from "@/components/search/provider-card";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import { getSavedAgencies, getSavedProviders } from "@/features/customer/favourites";
import { removeAgencyAction } from "@/features/customer/favourite-actions";
import { requireRole } from "@/lib/auth/guards";

export default async function SavedProfessionalsPage() {
  const { user } = await requireRole(["CUSTOMER"]);
  const [providers, agencies] = await Promise.all([getSavedProviders(user.id), getSavedAgencies(user.id)]);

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
        {agencies.length ? <section aria-labelledby="saved-agencies-heading" className="mb-9"><div className="mb-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Your shortlist</p><h2 id="saved-agencies-heading" className="mt-1 font-display text-xl font-extrabold text-midnight">Saved studios and agencies</h2></div><ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{agencies.map((agency) => <li key={agency.id}><article className="h-full overflow-hidden rounded-2xl border border-midnight/10 bg-white"><Link href={`/agencies/${agency.slug}`} className="block"><div className="relative flex aspect-[16/9] items-center justify-center bg-gradient-to-br from-midnight-raised to-midnight">{agency.coverImageUrl ? <div className="absolute inset-0 bg-cover bg-center opacity-70" style={{ backgroundImage: `url("\${agency.coverImageUrl}")` }} /> : null}<Building2 className="relative h-9 w-9 text-peach" /></div><div className="p-5"><h3 className="font-display text-lg font-bold text-midnight">{agency.name}</h3>{agency.tagline ? <p className="mt-1 line-clamp-2 text-sm text-slate-600">{agency.tagline}</p> : null}<div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-peach-deep text-peach-deep" />{agency.ratingCount ? `${agency.ratingAvg.toFixed(1)} (${agency.ratingCount})` : "New agency"}</span>{agency.locationLabel ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{agency.locationLabel}</span> : null}</div>{agency.startingPriceLabel ? <p className="mt-3 text-sm text-slate-600">From <strong className="text-midnight">{agency.startingPriceLabel}</strong></p> : null}</div></Link><form action={removeAgencyAction} className="border-t border-midnight/10 px-5 py-3"><input type="hidden" name="agencyId" value={agency.id} /><button type="submit" className="text-xs font-bold text-peach-deep hover:underline">Remove from saved</button></form></article></li>)}</ul></section> : null}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">{providers.length + agencies.length} saved {providers.length + agencies.length === 1 ? "item" : "items"}</p>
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
        ) : !agencies.length ? (
          <div className="rounded-2xl border border-midnight/10 bg-white px-6 py-12 text-center">
            <Heart className="mx-auto h-9 w-9 text-peach-deep" />
            <h2 className="mt-4 font-display text-xl font-bold text-midnight">No saved professionals or agencies yet</h2>
            <p className="mt-2 text-sm text-slate-600">Save verified professionals and agencies while browsing, then return here to compare your shortlist.</p>
            <Link href="/explore" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-midnight px-5 text-sm font-bold text-white">Explore professionals</Link>
          </div>
        ) : null}
      </section>
    </DashboardHome>
  );
}
