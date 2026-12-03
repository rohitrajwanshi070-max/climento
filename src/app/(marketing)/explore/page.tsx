import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Search, SlidersHorizontal, Users } from "lucide-react";
import { ButtonLink, Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ProviderCard } from "@/components/search/provider-card";
import { CityAutocomplete } from "@/components/search/city-autocomplete";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import { getCategoryGroups } from "@/features/services/category-queries";
import { getMarketplaceLocations, searchMarketplaceProviders } from "@/features/providers/marketplace-search";
import { getSavedProviderIds } from "@/features/customer/favourites";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Find photographers, videographers and creative professionals",
  description: "Discover verified photographers, videographers, studios and creative professionals across India on Climento.",
};

type SearchParams = {
  q?: string;
  category?: string;
  group?: string;
  state?: string;
  district?: string;
  city?: string;
  type?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  page?: string;
};

function pageHref(params: SearchParams, page: number) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, page: String(page) })) {
    if (value) query.set(key, value);
  }
  return `/explore?${query.toString()}`;
}

const fieldClass = "h-11 w-full rounded-xl border border-midnight/15 bg-white px-3 text-sm text-midnight outline-none transition focus:border-peach-deep focus:ring-2 focus:ring-peach/30";

export default async function ExplorePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const [{ category, group }, groups] = [params, await getCategoryGroups()];
  const selectedGroup = groups.find((entry) => entry.group === group);
  const selectedCategory = groups.flatMap((entry) => entry.categories).find((entry) => entry.slug === category);
  const visibleGroups = selectedGroup
    ? [selectedGroup]
    : category
      ? groups.map((entry) => ({ ...entry, categories: entry.categories.filter((item) => item.slug === category) })).filter((entry) => entry.categories.length > 0)
      : groups;

  const session = await getSession();
  const [locations, results, savedProviderIds] = await Promise.all([
    getMarketplaceLocations(params.state),
    searchMarketplaceProviders(params),
    session?.user.role === "CUSTOMER" ? getSavedProviderIds(session.user.id) : Promise.resolve([]),
  ]);

  return (
    <div className="min-h-[70vh] bg-ivory">
      <section className="relative isolate overflow-hidden bg-midnight-deep py-12 text-ivory sm:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_10%,rgba(233,191,168,0.18),transparent_42%)]" />
        <Container>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-mist transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home
          </Link>
          <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-peach">Climento marketplace · India</p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            {selectedCategory ? selectedCategory.name : selectedGroup ? selectedGroup.label : "Find your creative professional"}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-mist sm:text-lg">
            Discover verified photographers, videographers, studios, editors and production professionals for your next project.
          </p>
        </Container>
      </section>

      <Container className="py-9 sm:py-12">
        <section aria-labelledby="search-heading" className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_12px_40px_rgba(16,28,44,0.05)] sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-ivory text-midnight"><SlidersHorizontal className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <h2 id="search-heading" className="font-display text-xl font-extrabold text-midnight">Search professionals</h2>
              <p className="mt-0.5 text-sm text-slate-500">Filter by service, location, professional type and budget</p>
            </div>
          </div>
          <form action="/explore" method="get" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label htmlFor="market-q" className="mb-1.5 block text-xs font-semibold text-slate-600">Keyword</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                <input id="market-q" name="q" defaultValue={params.q} placeholder="Wedding photographer, video editor..." className={`${fieldClass} pl-9`} maxLength={80} />
              </div>
            </div>
            <div>
              <label htmlFor="market-category" className="mb-1.5 block text-xs font-semibold text-slate-600">Service category</label>
              <select id="market-category" name="category" defaultValue={params.category ?? ""} className={fieldClass}>
                <option value="">All categories</option>
                {groups.map((entry) => <optgroup key={entry.group} label={entry.label}>{entry.categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</optgroup>)}
              </select>
            </div>
            <div>
              <label htmlFor="market-type" className="mb-1.5 block text-xs font-semibold text-slate-600">Professional type</label>
              <select id="market-type" name="type" defaultValue={params.type ?? ""} className={fieldClass}>
                <option value="">All professionals</option>
                {Object.entries(PROVIDER_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="market-state" className="mb-1.5 block text-xs font-semibold text-slate-600">State / UT</label>
              <select id="market-state" name="state" defaultValue={params.state ?? ""} className={fieldClass}>
                <option value="">All India</option>
                {locations.states.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="market-district" className="mb-1.5 block text-xs font-semibold text-slate-600">District</label>
              <select id="market-district" name="district" defaultValue={params.district ?? ""} className={fieldClass}>
                <option value="">All districts</option>
                {locations.districts.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="market-city" className="mb-1.5 block text-xs font-semibold text-slate-600">City / town</label>
              <CityAutocomplete id="market-city" name="city" defaultValue={params.city ?? ""} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="market-sort" className="mb-1.5 block text-xs font-semibold text-slate-600">Sort by</label>
              <select id="market-sort" name="sort" defaultValue={params.sort ?? "recommended"} className={fieldClass}>
                <option value="recommended">Recommended</option>
                <option value="rating">Highest rated</option>
                <option value="price_low">Price: low to high</option>
                <option value="price_high">Price: high to low</option>
                <option value="newest">Recently joined</option>
              </select>
            </div>
            <div>
              <label htmlFor="market-min" className="mb-1.5 block text-xs font-semibold text-slate-600">Minimum price (₹)</label>
              <input id="market-min" name="minPrice" type="number" min="0" max="999999999" step="1" defaultValue={params.minPrice} placeholder="No minimum" className={fieldClass} />
            </div>
            <div>
              <label htmlFor="market-max" className="mb-1.5 block text-xs font-semibold text-slate-600">Maximum price (₹)</label>
              <input id="market-max" name="maxPrice" type="number" min="0" max="999999999" step="1" defaultValue={params.maxPrice} placeholder="No maximum" className={fieldClass} />
            </div>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit" variant="dark" className="min-w-40"><Search className="h-4 w-4" aria-hidden="true" /> Search professionals</Button>
              <ButtonLink href="/explore" variant="outlineDark">Clear filters</ButtonLink>
            </div>
          </form>
          <p className="mt-4 text-xs leading-5 text-slate-500">Only active, verified professional profiles are shown publicly. District choices are loaded from Climento&apos;s India location directory.</p>
        </section>

        <section className="mt-10" aria-labelledby="results-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Discover talent</p>
              <h2 id="results-heading" className="mt-1 font-display text-2xl font-extrabold text-midnight sm:text-3xl">Professionals for your project</h2>
              <p className="mt-2 text-sm text-slate-600">{results.total.toLocaleString("en-IN")} verified {results.total === 1 ? "professional" : "professionals"} found</p>
            </div>
          </div>

          {results.providers.length ? (
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {results.providers.map((provider) => <li key={provider.id}><ProviderCard provider={provider} canSave={session?.user.role === "CUSTOMER"} isSaved={savedProviderIds.includes(provider.id)} showLoginPrompt={!session} /></li>)}
            </ul>
          ) : (
            <div className="mt-6 rounded-2xl border border-midnight/10 bg-white px-6 py-12 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-ivory text-midnight"><Users className="h-6 w-6" aria-hidden="true" /></span>
              <h3 className="mt-4 font-display text-xl font-bold text-midnight">No matching professionals yet</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Try a different location or remove a filter. New verified professionals will appear here as they join Climento.</p>
              <ButtonLink href="/explore" variant="dark" className="mt-5">Clear all filters</ButtonLink>
            </div>
          )}

          {results.pageCount > 1 ? (
            <nav aria-label="Marketplace pagination" className="mt-8 flex items-center justify-center gap-3">
              {results.page > 1 ? <ButtonLink href={pageHref(params, results.page - 1)} variant="outlineDark">Previous</ButtonLink> : null}
              <span className="text-sm font-medium text-slate-600">Page {results.page} of {results.pageCount}</span>
              {results.page < results.pageCount ? <ButtonLink href={pageHref(params, results.page + 1)} variant="dark">Next <ArrowRight className="h-4 w-4" aria-hidden="true" /></ButtonLink> : null}
            </nav>
          ) : null}
        </section>

        <section className="mt-14 border-t border-midnight/10 pt-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-peach-deep">Browse by service</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-midnight">Explore creative categories</h2>
            </div>
            <div className="flex flex-wrap gap-4"><Link href="/agencies" className="text-sm font-semibold text-midnight underline underline-offset-4">Explore agencies and studios</Link><Link href="/register/professional" className="text-sm font-semibold text-midnight underline underline-offset-4">List your services on Climento</Link></div>
          </div>
          <div className="mb-6 flex flex-wrap gap-2">
            <Link href="/explore" className={`rounded-full border px-4 py-2 text-sm font-semibold ${!category && !group ? "border-midnight bg-midnight text-white" : "border-midnight/15 bg-white text-midnight hover:border-midnight"}`}>All services</Link>
            {groups.map((entry) => <Link key={entry.group} href={`/explore?group=${entry.group}`} className={`rounded-full border px-4 py-2 text-sm font-semibold ${group === entry.group ? "border-midnight bg-midnight text-white" : "border-midnight/15 bg-white text-midnight hover:border-midnight"}`}>{entry.label}</Link>)}
          </div>
          {visibleGroups.length ? (
            <div className="grid gap-5 lg:grid-cols-3">
              {visibleGroups.map((entry) => (
                <section key={entry.group} className="rounded-2xl border border-midnight/[0.08] bg-white p-5 shadow-sm">
                  <h3 className="font-display text-lg font-bold text-midnight">{entry.label}</h3>
                  <ul className="mt-3 space-y-1">
                    {entry.categories.map((item) => <li key={item.id}><Link href={`/explore?category=${item.slug}`} className="block rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-ivory hover:text-midnight">{item.name}</Link></li>)}
                  </ul>
                </section>
              ))}
            </div>
          ) : null}
        </section>
      </Container>
    </div>
  );
}
