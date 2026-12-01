import { ArrowRight, BriefcaseBusiness, ShieldCheck, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { HeroSearch } from "@/components/search/hero-search";
import { SITE } from "@/config/site";
import type { CategoryGroupDTO } from "@/features/services/types";
import { HeroFrames } from "./hero-frames";

export function Hero({ groups }: { groups: CategoryGroupDTO[] }) {
  return (
    <section className="relative isolate overflow-hidden bg-midnight-deep text-ivory">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_12%,rgba(233,191,168,0.2),transparent_42%),radial-gradient(ellipse_at_4%_80%,rgba(38,114,170,0.16),transparent_38%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-24 -z-10 h-[34rem] w-[34rem] rounded-full border border-white/[0.07]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 top-44 -z-10 h-[24rem] w-[24rem] rounded-full border border-white/[0.07]" />
      <Container className="relative grid gap-12 py-14 sm:py-20 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-24">
        <div className="lg:col-span-7">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-peach/30 bg-white/[0.06] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-peach">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            India&apos;s creative services marketplace
          </p>
          <h1 className="max-w-3xl text-balance font-display text-[2.7rem] font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-6xl lg:text-[4.4rem]">
            Find the talent behind your <span className="text-peach">best moments.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-mist sm:text-lg">
            From wedding photographers and filmmakers to editors, studios and production teams — discover the creative services your story deserves, across {SITE.launchRegion}.
          </p>
          <HeroSearch groups={groups} className="mt-9" />
          <div className="mt-5 flex flex-wrap gap-3">
            <ButtonLink href="/register" variant="outlineLight" size="md">
              Get started <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ButtonLink>
            <ButtonLink href="/register/professional" variant="primary" size="md">
              <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
              Join as a professional
            </ButtonLink>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs font-medium text-mist">
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-peach" /> Built with trust in mind</span>
            <span className="hidden h-1 w-1 rounded-full bg-peach/70 sm:block" />
            <span>For independent creators, studios & agencies</span>
          </div>
        </div>
        <HeroFrames className="grid lg:col-span-5" />
      </Container>
    </section>
  );
}
