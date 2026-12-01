import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

const REASONS = [
  {
    title: "Local talent, easier to discover",
    body: "Find creative professionals from your own town, nearby districts and cities across India.",
  },
  {
    title: "Portfolios that help you decide",
    body: "Explore real work and creative styles so you can shortlist people whose vision matches yours.",
  },
  {
    title: "Services beyond photography",
    body: "Discover videographers, editors, drone teams, studios, equipment rental and production support in one place.",
  },
  {
    title: "For solo creators and full teams",
    body: "Whether you are an independent photographer, a local studio or a large production agency, CLIMENTO is being built to support your work.",
  },
  {
    title: "Made for every kind of story",
    body: "From intimate family functions and weddings to commercial shoots, events and brand films.",
  },
] as const;

export function WhyClimento() {
  return (
    <section className="bg-ivory py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-12">
        <SectionHeading
          className="lg:col-span-4"
          title="One creative marketplace. Countless possibilities."
          description="A platform designed to connect people who need creative work with the people who make it happen."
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
