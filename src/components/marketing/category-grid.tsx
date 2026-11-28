import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { CategoryGroupDTO } from "@/features/services/types";

export function CategoryGrid({ groups }: { groups: CategoryGroupDTO[] }) {
  return (
    <section id="categories" className="scroll-mt-16 bg-ivory py-20 sm:py-28">
      <Container>
        <SectionHeading
          title="Browse by what you need"
          description="From a single portrait to a three-day wedding, find the right specialist for the job."
        />

        {groups.length === 0 ? (
          <p className="mt-14 border-l-2 border-peach-deep pl-5 text-slate-700">
            Service categories are being set up. Check back shortly.
          </p>
        ) : (
          <div className="mt-14 grid gap-12 lg:grid-cols-3">
            {groups.map((group) => (
              <div key={group.group}>
                <h3 className="border-b-2 border-midnight pb-3 font-display text-xl font-bold text-midnight">
                  {group.label}
                </h3>
                <ul className="divide-y divide-midnight/10">
                  {group.categories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/explore?category=${category.slug}`}
                        className="group flex items-center justify-between py-3 text-base text-midnight transition-colors hover:text-midnight focus-visible:outline focus-visible:outline-2 focus-visible:outline-peach-deep"
                      >
                        <span className="group-hover:underline group-hover:decoration-peach-deep group-hover:decoration-2 group-hover:underline-offset-4">
                          {category.name}
                        </span>
                        <ArrowUpRight
                          className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
