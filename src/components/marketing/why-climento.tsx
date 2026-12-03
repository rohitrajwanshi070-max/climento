import { Camera, MapPin, Film, Users, HeartHandshake } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

const REASONS = [
  {
    icon: MapPin,
    title: "Local talent, wider reach",
    body: "Designed to connect customers with creative professionals in nearby towns, districts and cities across India.",
  },
  {
    icon: Camera,
    title: "Portfolios at the centre",
    body: "Help customers understand a creator's style, experience and quality through their work.",
  },
  {
    icon: Film,
    title: "A complete creative ecosystem",
    body: "Photography, films, editing, drone work, studios, equipment and production support in one place.",
  },
  {
    icon: Users,
    title: "Made for every kind of creator",
    body: "From independent photographers and neighbourhood studios to specialist crews and established agencies.",
  },
  {
    icon: HeartHandshake,
    title: "A more thoughtful experience",
    body: "A platform being built around clear information, dependable connections and a better experience for both sides.",
  },
] as const;

export function WhyClimento() {
  return (
    <section className="bg-white py-20 sm:py-28">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-peach-deep">Why Climento</p>
            <SectionHeading
              title="A marketplace built around creativity."
              description="Great work happens everywhere. Finding the right people to create it should feel easier."
            />
            <div className="mt-8 rounded-2xl bg-ivory p-6">
              <p className="font-display text-2xl font-extrabold tracking-tight text-midnight">Click Memory Forever.</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">A simple idea at the heart of everything we&apos;re building.</p>
            </div>
          </div>
          <div className="divide-y divide-midnight/10 border-y border-midnight/10">
            {REASONS.map((reason, index) => {
              const Icon = reason.icon;
              return (
                <article key={reason.title} className="grid gap-4 py-7 sm:grid-cols-[3rem_1fr] sm:gap-6">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-ivory text-midnight">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-bold tracking-[0.15em] text-peach-deep">0{index + 1}</span>
                      <h3 className="font-display text-lg font-extrabold text-midnight">{reason.title}</h3>
                    </div>
                    <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">{reason.body}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
