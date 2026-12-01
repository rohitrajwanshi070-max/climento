import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

const REASONS = [
  {
    title: "Built for local discovery",
    body: "The platform is designed to help customers discover creative talent in their towns, nearby districts and cities across India.",
  },
  {
    title: "Work should speak for itself",
    body: "Portfolio-led profiles will help customers understand a creator's style, experience and the kind of work they do.",
  },
  {
    title: "More than photography",
    body: "The service catalogue covers videography, editing, drone work, studios, equipment rental and production support.",
  },
  {
    title: "For independent creators and teams",
    body: "Climento is being built for solo professionals, neighbourhood studios, specialist crews and established agencies.",
  },
  {
    title: "For every kind of project",
    body: "From weddings and family celebrations to events, commercial shoots, documentaries and brand films.",
  },
] as const;

export function WhyClimento() {
  return (
    <section className="bg-ivory py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-12">
        <SectionHeading
          className="lg:col-span-4"
          title="One creative marketplace. More ways to create."
          description="A focused platform bringing customers and the creative community closer together."
        />
        <dl className="divide-y divide-midnight/10 border-y border-midnight/10 lg:col-span-8">
          {REASONS.map((reason, index) => (
            <div key={reason.title} className="grid gap-2 py-6 sm:grid-cols-3 sm:gap-8">
              <dt className="font-display text-lg font-bold text-midnight">
                <span className="mr-3 text-sm font-semibold text-peach-deep">0{index + 1}</span>
                {reason.title}
              </dt>
              <dd className="leading-relaxed text-slate-700 sm:col-span-2">{reason.body}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
