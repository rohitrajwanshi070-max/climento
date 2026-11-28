import { Container } from "@/components/ui/container";
import { HeroSearch } from "@/components/search/hero-search";
import { SITE } from "@/config/site";
import type { CategoryGroupDTO } from "@/features/services/types";
import { HeroFrames } from "./hero-frames";

export function Hero({ groups }: { groups: CategoryGroupDTO[] }) {
  return (
    <section className="relative overflow-hidden bg-midnight-deep bg-[radial-gradient(60%_50%_at_85%_0%,rgba(233,191,168,0.14),transparent_70%)] text-ivory">
      <Container className="grid gap-14 py-16 sm:py-24 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <h1 className="text-balance font-display text-5xl font-extrabold leading-[1.03] tracking-tight sm:text-6xl lg:text-7xl">
            <span className="block">Creative Professionals.</span>
            <span className="block">One Marketplace.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-mist">
            Book photographers, videographers, editors and equipment rental. Launching in {SITE.launchRegion},
            built to cover all of India.
          </p>
          <HeroSearch groups={groups} className="mt-10" />
        </div>
        <HeroFrames className="hidden lg:col-span-5 lg:grid" />
      </Container>
    </section>
  );
}
