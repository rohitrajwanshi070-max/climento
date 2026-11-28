import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { SITE } from "@/config/site";

const REASONS = [
  {
    title: "Verified professionals",
    body: "Our team reviews each profile before it earns a verified badge, and you can filter results to verified professionals only.",
  },
  {
    title: "Packages you can compare",
    body: "See inclusions and prices side by side instead of waiting for a quote.",
  },
  {
    title: "Payments you can trust",
    body: "Payments are confirmed by the payment gateway, never by your browser, and card details do not pass through our servers.",
  },
  {
    title: "Reviews from real bookings",
    body: "Only customers with a completed booking can leave a verified review.",
  },
  {
    title: "Built for local work",
    body: `We are launching in ${SITE.launchRegion} and are built to cover every Indian state and district.`,
  },
] as const;

export function WhyClimento() {
  return (
    <section className="bg-ivory py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-12">
        <SectionHeading
          className="lg:col-span-4"
          title="Why book through CLIMENTO"
          description="Everything between your first search and the final delivery happens in one place."
        />
        <dl className="divide-y divide-midnight/10 border-y border-midnight/10 lg:col-span-8">
          {REASONS.map((reason) => (
            <div key={reason.title} className="grid gap-2 py-6 sm:grid-cols-3 sm:gap-8">
              <dt className="font-display text-lg font-bold text-midnight">{reason.title}</dt>
              <dd className="leading-relaxed text-slate-700 sm:col-span-2">{reason.body}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
