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

export function CategoryGrid({ groups }: { groups: CategoryGroupDTO[] }) {
  return (
    <section id="categories" className="scroll-mt-20 bg-ivory py-20 sm:py-28">
      <Container>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            title="Find the right creative service"
            description="From a once-in-a-lifetime celebration to your next brand film, explore the specialists and services that bring ideas to life."
          />
          <ButtonLink href="/explore" variant="dark" className="shrink-0">
            Explore all services <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        </div>

        {groups.length === 0 ? (
          <p className="mt-14 rounded-2xl border border-midnight/10 bg-white p-6 text-slate-700">
            Our service catalogue is being prepared. Please check back soon.
          </p>
        ) : (
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {groups.map((group) => {
              const Icon = GROUP_ICONS[group.group as keyof typeof GROUP_ICONS] ?? Sparkles;
              return (
                <section key={group.group} className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-center gap-3 border-b border-midnight/10 pb-5">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-peach/25 text-midnight">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-xl font-bold text-midnight">{group.label}</h3>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {group.categories.map((category) => (
                      <li key={category.id}>
                        <Link
                          href={`/explore?category=${category.slug}`}
                          className="group flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-ivory hover:text-midnight focus-visible:outline focus-visible:outline-2 focus-visible:outline-peach-deep"
                        >
                          <span>{category.name}</span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-peach-deep opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <ButtonLink href={`/explore?group=${group.group}`} variant="outlineDark" className="mt-5 w-full">
                    Browse {group.label.toLowerCase()} <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
