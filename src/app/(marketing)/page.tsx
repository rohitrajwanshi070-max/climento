import type { Metadata } from "next";
import { BecomeProfessional } from "@/components/marketing/become-professional";
import { CategoryGrid } from "@/components/marketing/category-grid";
import { Faq } from "@/components/marketing/faq";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { ProvidersEmptyState, ProviderShowcase } from "@/components/marketing/provider-showcase";
import { WhyClimento } from "@/components/marketing/why-climento";
import { JsonLd } from "@/components/seo/json-ld";
import { SITE } from "@/config/site";
import { getFeaturedProviders, getTopRatedProviders } from "@/features/providers/provider-queries";
import { getCategoryGroups } from "@/features/services/category-queries";

// Live data (categories, providers). Caching strategy is revisited in the performance phase.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [groups, featured, topRated] = await Promise.all([
    getCategoryGroups(),
    getFeaturedProviders(),
    getTopRatedProviders(),
  ]);
  const hasProviders = featured.length + topRated.length > 0;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "Organization", name: SITE.name, url: SITE.url, slogan: SITE.tagline },
            { "@type": "WebSite", name: SITE.name, url: SITE.url, description: SITE.description },
          ],
        }}
      />
      <Hero groups={groups} />
      <CategoryGrid groups={groups} />

      {hasProviders ? (
        <>
          {featured.length > 0 ? (
            <ProviderShowcase
              title="Featured professionals"
              description="Hand-picked, verified photographers, videographers and studios."
              providers={featured}
            />
          ) : null}
          {topRated.length > 0 ? (
            <ProviderShowcase
              title="Top-rated providers"
              description="Ranked by reviews from completed bookings."
              providers={topRated}
            />
          ) : null}
        </>
      ) : (
        <ProvidersEmptyState />
      )}

      <HowItWorks />
      <WhyClimento />
      <BecomeProfessional />
      <Faq />
    </>
  );
}
