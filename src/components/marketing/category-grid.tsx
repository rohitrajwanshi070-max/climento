import Link from "next/link";
import { ArrowRight, Camera, Clapperboard, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { CategoryGroupDTO } from "@/features/services/types";

const GROUP_ICONS = {
  PHOTOGRAPHY: Camera,
  VIDEOGRAPHY: Clapperboard,
  ADDITIONAL: Sparkles,
} as const;

const GROUP_NOTES: Record<string, string> = {
  PHOTOGRAPHY: "Capture people, places and once-in-a-lifetime moments.",
  VIDEOGRAPHY: "Turn real moments and bold ideas into moving stories.",
  ADDITIONAL: "Find the specialist tools and creative support for your project.",
};

export function CategoryGrid({ groups }: { groups: CategoryGroupDTO[] }) {
  return (
    <section id="categories" className="scroll-mt-20 bg-ivory py-20 sm:py-28">
      <Container>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-peach-deep">Explore the marketplace</p>
            <SectionHeading
              title="Everything creative, in one place."
              description="Whether you're planning a wedding, producing a film or growing a brand, start with the service you need."
            />
          </div>
          <ButtonLink href="/explore" variant="dark" className="shrink-0">
            View all services <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        </div>

        {groups.length === 0 ? (
          <p className="mt-12 rounded-2xl border border-midnight/10 bg-white p-6 text-slate-700">
            Our service catalogue is being prepared. Please check back soon.
          </p>
        ) : (
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {groups.map((group, index) => {
              const Icon = GROUP_ICONS[group.group as keyof typeof GROUP_ICONS] ?? Sparkles;
              return (
                <section key={group.group} className="group relative overflow-hidden rounded-[1.65rem] border border-midnight/[0.08] bg-white p-6 shadow-[0_12px_40px_rgba(16,28,44,0.045)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_55px_rgba(16,28,44,0.1)] sm:p-7">
                  <div aria-hidden="true" className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-peach/10 transition-transform duration-500 group-hover:scale-125" />
                  <div className="relative flex items-start justify-between gap-4">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-midnight text-peach shadow-sm">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-display text-4xl font-extrabold text-midnight/[0.08]">0{index + 1}</span>
                  </div>
                  <div className="relative mt-6 border-b border-midnight/[0.08] pb-5">
                    <h3 className="font-display text-xl font-extrabold tracking-tight text-midnight">{group.label}</h3>
                    <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{GROUP_NOTES[group.group] ?? "Explore services and specialists for your next creative project."}</p>
                  </div>
                  <ul className="relative mt-4 space-y-1">
                    {group.categories.map((category) => (
                      <li key={category.id}>
                        <Link
                          href={`/explore?category=${category.slug}`}
                          className="group/link flex min-h-10 items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-ivory hover:text-midnight focus-visible:outline focus-visible:outline-2 focus-visible:outline-peach-deep"
                        >
                          <span>{category.name}</span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-peach-deep opacity-0 transition-all group-hover/link:translate-x-0.5 group-hover/link:opacity-100 group-focus-visible/link:opacity-100" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <ButtonLink href={`/explore?group=${group.group}`} variant="outlineDark" className="relative mt-5 w-full justify-between">
                    Explore {group.label.toLowerCase()} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </ButtonLink>
                </section>
              );
            })}
          </div>
        )}
      </Container>
    </section>
  );
}
