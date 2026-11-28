import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

const STEPS = [
  {
    title: "Find the right professional",
    body: "Search by what you need and where. Filter by budget, rating, experience and availability.",
  },
  {
    title: "Compare packages",
    body: "Every package lists what you get: hours, team size, edited photos or films, albums and delivery time.",
  },
  {
    title: "Send a booking request",
    body: "Choose a date and add your event details. The professional accepts or declines, and your date is held once they accept.",
  },
  {
    title: "Pay the deposit and shoot",
    body: "Your booking is confirmed when the payment gateway verifies the deposit. Chat in the app, then review the work after delivery.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 bg-midnight-raised py-20 text-ivory sm:py-28">
      <Container>
        <SectionHeading tone="dark" title="From first search to final delivery" />
        <ol className="mt-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t border-ivory/15 pt-6">
              <span className="font-display text-5xl font-extrabold text-peach">{index + 1}</span>
              <h3 className="mt-4 font-display text-xl font-bold">{step.title}</h3>
              <p className="mt-3 leading-relaxed text-mist">{step.body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
