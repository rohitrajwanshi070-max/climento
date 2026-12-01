import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

const STEPS = [
  {
    title: "Tell us what you need",
    body: "Choose a creative service and enter your city, town or district to discover relevant professionals.",
  },
  {
    title: "Explore portfolios",
    body: "Compare creative styles, experience, services and package details before you make a decision.",
  },
  {
    title: "Send your request",
    body: "Share your event date, location and requirements with the professional or team you want to work with.",
  },
  {
    title: "Bring your story to life",
    body: "Coordinate the work, receive your photos or films, and share feedback after the experience.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 bg-midnight-raised py-20 text-ivory sm:py-28">
      <Container>
        <SectionHeading
          tone="dark"
          title="Your story. The right creative team."
          description="A simple path from finding inspiration to choosing the people who will capture it."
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
