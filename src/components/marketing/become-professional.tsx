import { ArrowRight, Building2, Camera, Clapperboard, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export function BecomeProfessional() {
  return (
    <section id="for-professionals" className="scroll-mt-20 overflow-hidden bg-midnight py-20 text-ivory sm:py-28">
      <Container className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-96 w-96 rounded-full border border-peach/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-64 w-64 rounded-full border border-peach/10" />
        <div className="relative grid gap-12 lg:grid-cols-[1fr_0.75fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-peach">For creative professionals</p>
            <h2 className="mt-4 max-w-2xl text-balance font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
              Let your work open the next door.
            </h2>
            <p className="mt-5 max-w-xl text-base leading-8 text-mist sm:text-lg">
              Whether you&apos;re an independent creator, a local studio or a full production team, Climento is being built to help the right customers discover your work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/register/professional" size="lg">
                Create professional account <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/register/agency" variant="outlineLight" size="lg">
                Register an agency
              </ButtonLink>
            </div>
            <p className="mt-4 text-xs leading-6 text-mist/75">Early registration is open. Marketplace features will be introduced in stages.</p>
          </div>
          <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.045] p-6 shadow-2xl shadow-black/10 sm:p-8">
            <h3 className="font-display text-xl font-extrabold">Who can join Climento?</h3>
            <p className="mt-2 text-sm leading-6 text-mist">A place for the people who make stories happen.</p>
            <ul className="mt-7 space-y-5">
              {[
                { icon: Camera, title: "Photographers & studios", detail: "Wedding, portrait, event and commercial photography" },
                { icon: Clapperboard, title: "Filmmakers & editors", detail: "Videography, post-production and creative films" },
                { icon: Building2, title: "Agencies & production teams", detail: "Full-service teams, crews and specialist services" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-peach/10 text-peach"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-ivory">{item.title}</span>
                      <span className="mt-1 block text-sm leading-6 text-mist">{item.detail}</span>
                    </span>
                    <Check className="ml-auto mt-1 h-4 w-4 shrink-0 text-peach" aria-hidden="true" />
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
