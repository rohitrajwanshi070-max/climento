import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, MapPin, Star } from "lucide-react";
import { ButtonLink, Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { getMarketplaceLocations } from "@/features/providers/marketplace-search";
import { searchMarketplaceAgencies } from "@/features/providers/agency-marketplace-search";
import { getCategoryGroups } from "@/features/services/category-queries";
import { CityAutocomplete } from "@/components/search/city-autocomplete";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Find verified photography and production agencies",
  description: "Discover verified photography studios, wedding production houses and creative agencies across India on Climento.",
};

type SearchParams = { q?: string; category?: string; state?: string; district?: string; city?: string; sort?: string; page?: string };
const fieldClass = "h-11 w-full rounded-xl border border-midnight/15 bg-white px-3 text-sm text-midnight outline-none transition focus:border-peach-deep focus:ring-2 focus:ring-peach/30";

function pageHref(params: SearchParams, page: number) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, page: String(page) })) if (value) query.set(key, value);
  return `/agencies?${query.toString()}`;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

export default async function AgenciesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const [locations, results, groups] = await Promise.all([
    getMarketplaceLocations(params.state),
    searchMarketplaceAgencies(params),
    getCategoryGroups(),
  ]);

  return (
    <div className="min-h-[70vh] bg-ivory">
      <section className="bg-midnight-deep py-12 text-white sm:py-16">
        <Container>
          <Link href="/explore" className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to professionals</Link>
          <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-peach">Climento · Creative teams</p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Find a creative agency or studio</h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-mist">Explore verified studios, wedding production houses and creative teams for projects of every scale across India.</p>
        </Container>
      </section>
      <Container className="py-9 sm:py-12">
        <form action="/agencies" method="get" className="grid gap-4 rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4 sm:p-7">
          <div className="sm:col-span-2">
            <label htmlFor="agency-q" className="mb-1.5 block text-xs font-semibold text-slate-600">Agency or service</label>
            <input id="agency-q" name="q" defaultValue={params.q} maxLength={80} placeholder="Studio name, wedding films, photography..." className={fieldClass} />
          </div>
          <div>
            <label htmlFor="agency-category" className="mb-1.5 block text-xs font-semibold text-slate-600">Category</label>
            <select id="agency-category" name="category" defaultValue={params.category ?? ""} className={fieldClass}>
              <option value="">All categories</option>
              {groups.map((group) => <optgroup key={group.group} label={group.label}>{group.categories.map((category) => <option key={category.id} value={category.slug}>{category.name}</option>)}</optgroup>)}
            </select>
          </div>
          <div>
            <label htmlFor="agency-state" className="mb-1.5 block text-xs font-semibold text-slate-600">State / UT</label>
            <select id="agency-state" name="state" defaultValue={params.state ?? ""} className={fieldClass}>
              <option value="">All India</option>
              {locations.states.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="agency-district" className="mb-1.5 block text-xs font-semibold text-slate-600">District</label>
            <select id="agency-district" name="district" defaultValue={params.district ?? ""} className={fieldClass}>
              <option value="">All districts</option>
              {locations.districts.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="agency-city" className="mb-1.5 block text-xs font-semibold text-slate-600">City / town</label>
            <CityAutocomplete id="agency-city" name="city" defaultValue={params.city ?? ""} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="agency-sort" className="mb-1.5 block text-xs font-semibold text-slate-600">Sort by</label>
            <select id="agency-sort" name="sort" defaultValue={params.sort ?? "recommended"} className={fieldClass}>
              <option value="recommended">Recommended</option><option value="rating">Highest rated</option><option value="newest">Recently joined</option>
            </select>
          </div>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="submit" variant="dark">Search agencies</Button>
            <ButtonLink href="/agencies" variant="outlineDark">Clear filters</ButtonLink>
          </div>
        </form>

        <div className="mt-9 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Verified creative teams</p><h2 className="mt-1 font-display text-2xl font-extrabold text-midnight sm:text-3xl">Agencies and studios</h2><p className="mt-2 text-sm text-slate-600">{results.total.toLocaleString("en-IN")} verified {results.total === 1 ? "agency" : "agencies"} found</p></div>
          <Link href="/register/agency" className="text-sm font-semibold text-midnight underline underline-offset-4">Register your agency</Link>
        </div>

        {results.agencies.length ? (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.agencies.map((agency) => (
              <li key={agency.id}>
                <article className="overflow-hidden rounded-2xl border border-midnight/10 bg-white shadow-sm transition-shadow hover:shadow-lg">
                  <Link href={`/agencies/${agency.slug}`} className="block">
                    <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-gradient-to-br from-midnight-raised to-midnight">
                      {agency.coverImageUrl ? <div className="absolute inset-0 bg-cover bg-center opacity-70" style={{ backgroundImage: `url("${agency.coverImageUrl}")` }} /> : null}
                      <span className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/20 bg-white/10 font-display text-2xl font-extrabold text-peach backdrop-blur">{initials(agency.name)}</span>
                    </div>
                    <div className="p-5">
                      <h3 className="flex items-center gap-2 font-display text-lg font-bold text-midnight">{agency.name}<BadgeCheck className="h-5 w-5 shrink-0 text-peach-deep" aria-label="Verified agency" /></h3>
                      {agency.tagline ? <p className="mt-2 line-clamp-2 text-sm text-slate-600">{agency.tagline}</p> : null}
                      {agency.locationLabel ? <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><MapPin className="h-3.5 w-3.5" />{agency.locationLabel}</p> : null}
                      <div className="mt-5 flex items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-1.5 text-midnight"><Star className="h-4 w-4 fill-peach-deep text-peach-deep" />{agency.ratingCount ? `${agency.ratingAvg.toFixed(1)} (${agency.ratingCount})` : "New agency"}</span>
                        {agency.startingPriceLabel ? <span className="text-slate-600">From <strong className="text-midnight">{agency.startingPriceLabel}</strong></span> : null}
                      </div>
                    </div>
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 rounded-2xl border border-midnight/10 bg-white px-6 py-12 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-ivory text-midnight"><Building2 className="h-6 w-6" /></span>
            <h3 className="mt-4 font-display text-xl font-bold text-midnight">No verified agencies match these filters</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Try another location or clear your filters. Agencies appear publicly after Climento verification.</p>
            <ButtonLink href="/agencies" variant="dark" className="mt-5">Clear filters</ButtonLink>
          </div>
        )}
        {results.pageCount > 1 ? <nav aria-label="Agency pagination" className="mt-8 flex items-center justify-center gap-3">{results.page > 1 ? <ButtonLink href={pageHref(params, results.page - 1)} variant="outlineDark">Previous</ButtonLink> : null}<span className="text-sm text-slate-600">Page {results.page} of {results.pageCount}</span>{results.page < results.pageCount ? <ButtonLink href={pageHref(params, results.page + 1)} variant="dark">Next <ArrowRight className="h-4 w-4" /></ButtonLink> : null}</nav> : null}
      </Container>
    </div>
  );
}
