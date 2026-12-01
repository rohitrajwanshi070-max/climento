import { ArrowRight, Building2, Camera, Clapperboard } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export function BecomeProfessional() {
  return (
    <section id="for-professionals" className="scroll-mt-20 bg-midnight py-20 text-ivory sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-peach">For creative professionals</p>
          <h2 className="mt-4 max-w-2xl text-balance font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Your work deserves to be discovered.
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mist">
            Whether you work independently or run a creative team, Climento is being built to help customers discover
            the people behind memorable photographs, films and experiences.
          </p>
          <ul className="mt-7 grid gap-3 text-sm text-mist sm:grid-cols-2">
            <li className="flex items-center gap-3"><Camera className="h-5 w-5 text-peach" /> Photographers and studios</li>
            <li className="flex items-center gap-3"><Clapperboard className="h-5 w-5 text-peach" /> Filmmakers and editors</li>
            <li className="flex items-center gap-3"><Building2 className="h-5 w-5 text-peach" /> Agencies and production teams</li>
          </ul>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:flex-col lg:items-stretch lg:justify-self-end">
          <ButtonLink href="/register/professional" size="lg">
            Register as a professional <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
          <ButtonLink href="/register/agency" variant="outlineLight" size="lg">
            Register your agency
          </ButtonLink>
          <p className="text-xs leading-relaxed text-mist/75">
            Early registration is open. Marketplace features will be introduced in stages as the platform develops.
          </p>
        </div>
      </Container>
    </section>
  );
}
