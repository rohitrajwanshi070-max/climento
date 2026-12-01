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
      <section className="relative isolate overflow-hidden bg-midnight-deep py-14 text-ivory sm:py-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_10%,rgba(233,191,168,0.18),transparent_42%)]" />
        <Container>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-mist transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home
          </Link>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-peach">The Climento catalogue</p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            {selectedCategory ? selectedCategory.name : selectedGroup ? selectedGroup.label : "Explore creative services"}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-mist sm:text-lg">
            Find the creative service your project needs — from photography and films to editing, equipment and production support.
          </p>
          <div className="mt-7 flex flex-wrap gap-2 text-xs font-semibold text-mist">
            <span className="rounded-full border border-white/15 bg-white/[0.05] px-3 py-2">Photography</span>
            <span className="rounded-full border border-white/15 bg-white/[0.05] px-3 py-2">Videography</span>
            <span className="rounded-full border border-white/15 bg-white/[0.05] px-3 py-2">Editing</span>
            <span className="rounded-full border border-white/15 bg-white/[0.05] px-3 py-2">Production</span>
          </div>
        </Container>
      </section>

      <Container className="py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <Link href="/explore" className={`rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors ${!category && !group ? "border-midnight bg-midnight text-white shadow-sm" : "border-midnight/15 bg-white text-midnight hover:border-midnight"}`}>
            All services
          </Link>
          {groups.map((entry) => (
            <Link key={entry.group} href={`/explore?group=${entry.group}`} className={`rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors ${group === entry.group ? "border-midnight bg-midnight text-white shadow-sm" : "border-midnight/15 bg-white text-midnight hover:border-midnight"}`}>
              {entry.label}
            </Link>
          ))}
        </div>

        {visibleGroups.length ? (
          <div className="grid gap-5 lg:grid-cols-3">
            {visibleGroups.map((entry, index) => {
              const Icon = entry.group === "PHOTOGRAPHY" ? Camera : entry.group === "VIDEOGRAPHY" ? Clapperboard : Sparkles;
              return (
                <section key={entry.group} className="rounded-[1.6rem] border border-midnight/[0.08] bg-white p-6 shadow-[0_12px_40px_rgba(16,28,44,0.045)] transition-shadow hover:shadow-[0_20px_48px_rgba(16,28,44,0.09)] sm:p-7">
                  <div className="flex items-center justify-between border-b border-midnight/[0.08] pb-5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 place-items-center rounded-xl bg-midnight text-peach"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      <h2 className="font-display text-xl font-extrabold text-midnight">{entry.label}</h2>
                    </div>
                    <span className="font-display text-3xl font-extrabold text-midnight/10">0{index + 1}</span>
                  </div>
                  <ul className="mt-4 space-y-1">
                    {entry.categories.map((item) => (
                      <li key={item.id}>
                        <Link href={`/explore?category=${item.slug}`} className={`group flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-ivory ${category === item.slug ? "bg-ivory text-midnight" : "text-slate-700"}`}>
                          {item.name}
                          <ArrowRight className="h-4 w-4 shrink-0 text-peach-deep opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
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
            <h2 className="font-display text-xl font-bold text-midnight">We couldn&apos;t find that category</h2>
            <p className="mt-2 text-slate-600">Choose another service from the catalogue.</p>
            <ButtonLink href="/explore" variant="dark" className="mt-5">View all services</ButtonLink>
          </div>
        )}

        <section className="relative mt-10 overflow-hidden rounded-[1.75rem] border border-peach-deep/20 bg-white p-7 shadow-[0_12px_40px_rgba(16,28,44,0.04)] sm:p-9">
          <div aria-hidden="true" className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-peach/10" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Marketplace launch update</p>
            <h2 className="mt-3 max-w-2xl font-display text-2xl font-extrabold text-midnight sm:text-3xl">The creative directory is growing.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
              You can explore the service catalogue today. Public provider profiles, availability checks and booking will be introduced as professionals are onboarded and the marketplace launch progresses.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/register" variant="dark">Create a customer account <ArrowRight className="h-4 w-4" aria-hidden="true" /></ButtonLink>
              <ButtonLink href="/register/professional" variant="outlineDark">Join as a professional</ButtonLink>
            </div>
          </div>
        </section>
      </Container>
    </div>
  );
}
