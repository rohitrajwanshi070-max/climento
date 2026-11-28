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
        <SectionHeading title={title} description={description} />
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

/** Shown while no professional has been verified yet, so the page invites action instead of looking broken. */
export function ProvidersEmptyState() {
  return (
    <section className="bg-ivory py-16 sm:py-20">
      <Container>
        <div className="max-w-2xl border-l-2 border-peach-deep pl-6">
          <h2 className="font-display text-2xl font-extrabold text-midnight">Verified professionals will appear here</h2>
          <p className="mt-3 leading-relaxed text-slate-700">
            We are onboarding our first photographers, videographers and studios. If you work in this field, you can
            create your profile today.
          </p>
          <ButtonLink href="/register/professional" variant="dark" className="mt-6">
            Create a professional profile
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
