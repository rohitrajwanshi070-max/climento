import { Container } from "@/components/ui/container";
import { HeroSearch } from "@/components/search/hero-search";
import { SITE } from "@/config/site";
import type { CategoryGroupDTO } from "@/features/services/types";
import { HeroFrames } from "./hero-frames";

export function Hero({ groups }: { groups: CategoryGroupDTO[] }) {
  return (
    <section className="relative isolate overflow-hidden bg-midnight-deep bg-[radial-gradient(55%_55%_at_85%_8%,rgba(233,191,168,0.18),transparent_72%)] text-ivory">
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-20 h-80 w-80 rounded-full border border-ivory/5" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-36 h-48 w-48 rounded-full border border-ivory/5" />
      <Container className="relative grid gap-14 py-16 sm:py-24 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-peach/30 bg-ivory/5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-peach">
            <span className="h-1.5 w-1.5 rounded-full bg-peach" />
            India's creative services marketplace
          </p>
          <h1 className="max-w-3xl text-balance font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            Every moment deserves a <span className="text-peach">perfect frame.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-mist sm:text-xl">
            Discover photographers, wedding filmmakers, editors, studios and creative teams for every story —
            from your hometown to anywhere across {SITE.launchRegion}.
          </p>
          <HeroSearch groups={groups} className="mt-10" />
          <p className="mt-5 text-xs font-medium tracking-wide text-mist/75">
            PHOTOGRAPHY <span className="px-2 text-peach">·</span> VIDEOGRAPHY <span className="px-2 text-peach">·</span> DRONE <span className="px-2 text-peach">·</span> EDITING <span className="px-2 text-peach">·</span> EQUIPMENT
          </p>
        </div>
        <HeroFrames className="hidden lg:col-span-5 lg:grid" />
      </Container>
    </section>
  );
}
