import { ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { ProviderCard } from "@/components/search/provider-card";
import type { ProviderCardData } from "@/features/providers/types";

interface ProviderShowcaseProps {
  title: string;
  description?: string;
  providers: ProviderCardData[];
}

export function ProviderShowcase({ title, description, providers }: ProviderShowcaseProps) {
  return (
    <section className="bg-ivory py-16 sm:py-20">
      <Container>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading title={title} description={description} />
          <ButtonLink href="/explore" variant="outlineDark" className="shrink-0">
            Explore services <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        </div>
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((provider) => (
            <li key={provider.id}>
              <ProviderCard provider={provider} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** Honest early-stage state: no public provider profiles are currently available. */
export function ProvidersEmptyState() {
  return (
    <section className="bg-white py-16 sm:py-20">
      <Container>
        <div className="rounded-3xl border border-midnight/10 bg-ivory p-7 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">The directory is growing</p>
          <div className="mt-3 grid gap-7 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-midnight sm:text-3xl">Be among the first creative professionals on Climento.</h2>
              <p className="mt-3 max-w-2xl leading-relaxed text-slate-700">
                We are preparing the public professional directory. Independent creators, local studios and production
                teams can register while the marketplace is being built.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <ButtonLink href="/register/professional" variant="dark">
                Register as a professional <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/register/agency" variant="outlineDark">Register an agency</ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
