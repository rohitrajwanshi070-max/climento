import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

const STEPS = [
  {
    title: "Choose your service",
    body: "Start with the kind of photography, film or creative support your project needs.",
  },
  {
    title: "Discover creative talent",
    body: "As the directory opens, explore professional profiles, portfolios, experience and service details.",
  },
  {
    title: "Share your brief",
    body: "When booking launches, send your event date, location and requirements to the professional you choose.",
  },
  {
    title: "Create something memorable",
    body: "Work with your selected creative team and bring your celebration, story or brand vision to life.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-midnight-raised py-20 text-ivory sm:py-28">
      <Container>
        <SectionHeading
          tone="dark"
          title="A clearer way to find creative talent."
          description="Climento is being developed to make the journey from finding inspiration to choosing the right creative team simpler."
        />
        <ol className="mt-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t border-ivory/15 pt-6">
              <span className="font-display text-5xl font-extrabold text-peach">{String(index + 1).padStart(2, "0")}</span>
              <h3 className="mt-4 font-display text-xl font-bold">{step.title}</h3>
              <p className="mt-3 leading-relaxed text-mist">{step.body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
