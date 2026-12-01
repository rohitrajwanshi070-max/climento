import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Camera, Clapperboard, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { getCategoryGroups } from "@/features/services/category-queries";

export const metadata: Metadata = {
  title: "Explore creative services",
  description: "Browse photography, videography, editing, equipment and production services on Climento.",
};

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; group?: string }>;
}) {
  const [{ category, group }, groups] = await Promise.all([searchParams, getCategoryGroups()]);
  const selectedGroup = groups.find((entry) => entry.group === group);
  const selectedCategory = groups.flatMap((entry) => entry.categories).find((entry) => entry.slug === category);
  const visibleGroups = selectedGroup
    ? [selectedGroup]
    : category
      ? groups.map((entry) => ({ ...entry, categories: entry.categories.filter((item) => item.slug === category) })).filter((entry) => entry.categories.length > 0)
      : groups;

  return (
    <div className="min-h-[70vh] bg-ivory">
      <section className="bg-midnight-deep py-14 text-ivory sm:py-20">
        <Container>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-mist transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home
          </Link>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-peach">Climento service catalogue</p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            {selectedCategory ? selectedCategory.name : selectedGroup ? selectedGroup.label : "Explore creative services"}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-mist">
            Find the kind of creative work you need. Our catalogue brings photography, films, editing, equipment and production services together in one place.
          </p>
        </Container>
      </section>

      <Container className="py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <Link href="/explore" className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${!category && !group ? "border-midnight bg-midnight text-white" : "border-midnight/15 bg-white text-midnight hover:border-midnight"}`}>
            All services
          </Link>
          {groups.map((entry) => (
            <Link key={entry.group} href={`/explore?group=${entry.group}`} className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${group === entry.group ? "border-midnight bg-midnight text-white" : "border-midnight/15 bg-white text-midnight hover:border-midnight"}`}>
              {entry.label}
            </Link>
          ))}
        </div>

        {visibleGroups.length ? (
          <div className="grid gap-7 lg:grid-cols-3">
            {visibleGroups.map((entry) => {
              const Icon = entry.group === "PHOTOGRAPHY" ? Camera : entry.group === "VIDEOGRAPHY" ? Clapperboard : Sparkles;
              return (
                <section key={entry.group} className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-3 border-b border-midnight/10 pb-4">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-peach/25 text-midnight"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <h2 className="font-display text-xl font-bold text-midnight">{entry.label}</h2>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {entry.categories.map((item) => (
                      <li key={item.id}>
                        <Link href={`/explore?category=${item.slug}`} className={`flex min-h-11 items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-ivory ${category === item.slug ? "bg-ivory text-midnight" : "text-slate-700"}`}>
                          {item.name}<ArrowRight className="h-4 w-4 text-peach-deep" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-midnight/10 bg-white p-8">
            <h2 className="font-display text-xl font-bold text-midnight">We couldn't find that category</h2>
            <p className="mt-2 text-slate-600">Choose another service from the catalogue.</p>
            <ButtonLink href="/explore" variant="dark" className="mt-5">View all services</ButtonLink>
          </div>
        )}

        <section className="mt-10 rounded-3xl border border-peach-deep/20 bg-white p-7 sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Marketplace launch update</p>
          <h2 className="mt-3 max-w-2xl font-display text-2xl font-extrabold text-midnight sm:text-3xl">The professional directory is being prepared.</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-slate-700">
            You can explore the service catalogue today. Public provider profiles, availability checks and booking will be introduced as professionals are onboarded and the marketplace launch progresses.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/register" variant="dark">Create a customer account <ArrowRight className="h-4 w-4" aria-hidden="true" /></ButtonLink>
            <ButtonLink href="/register/professional" variant="outlineDark">Join as a professional</ButtonLink>
          </div>
        </section>
      </Container>
    </div>
  );
}
