import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export function BecomeProfessional() {
  return (
    <section id="for-professionals" className="scroll-mt-16 bg-midnight py-20 text-ivory sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <h2 className="text-balance font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Grow your photography or video business
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mist">
            Build a storefront with your portfolio, packages and availability. Customers book you directly, and
            earnings and payouts are tracked in your dashboard.
          </p>
          <p className="mt-4 max-w-xl leading-relaxed text-mist">
            For photographers, videographers, cinematographers, editors, studios, equipment rental providers and
            production crews.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
          <ButtonLink href="/register/professional" size="lg">
            Create a professional profile
          </ButtonLink>
          <ButtonLink href="/register/agency" variant="outlineLight" size="lg">
            Register an agency
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
