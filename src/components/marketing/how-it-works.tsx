import { ArrowUpRight, Compass, MessageCircle, Search, Sparkles } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

const STEPS = [
  {
    icon: Search,
    title: "Explore what you need",
    body: "Choose photography, videography, editing or another creative service for your project.",
  },
  {
    icon: Compass,
    title: "Discover the right talent",
    body: "Explore local creators, studios and teams as professional profiles become available.",
  },
  {
    icon: MessageCircle,
    title: "Share your requirements",
    body: "Tell your chosen creative team about your date, location, style and expectations when booking opens.",
  },
  {
    icon: Sparkles,
    title: "Make it memorable",
    body: "Bring your vision to life with the people and creative skills that fit your story.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-midnight-raised py-20 text-ivory sm:py-28">
      <Container>
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-peach">Simple by design</p>
            <SectionHeading
              tone="dark"
              title="From your idea to the right creative team."
              description="We're shaping Climento to make discovering creative talent feel clear, confident and straightforward."
            />
          </div>
          <p className="max-w-lg text-sm leading-7 text-mist lg:justify-self-end">
            The marketplace is opening in stages. You can explore the service catalogue and register now; public provider discovery and booking will follow as those features are released.
          </p>
        </div>
        <ol className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="relative rounded-2xl border border-white/10 bg-white/[0.035] p-6 transition-colors hover:border-peach/30 hover:bg-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-peach/10 text-peach">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-3xl font-extrabold text-white/20">{String(index + 1).padStart(2, "0")}</span>
                </div>
                <h3 className="mt-7 font-display text-lg font-extrabold">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-mist">{step.body}</p>
                {index < STEPS.length - 1 ? <ArrowUpRight className="absolute right-5 top-5 hidden h-4 w-4 text-peach/50 lg:block" aria-hidden="true" /> : null}
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
