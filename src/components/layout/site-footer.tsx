import Link from "next/link";
import { ArrowRight, ArrowUpRight, ArrowUp, Camera, Heart, Sparkles } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { SITE } from "@/config/site";

const FOOTER_GROUPS = [
  {
    title: "Discover",
    links: [
      { label: "Explore all services", href: "/explore" },
      { label: "How Climento works", href: "/#how-it-works" },
      { label: "Frequently asked questions", href: "/#faq" },
    ],
  },
  {
    title: "For professionals",
    links: [
      { label: "Join as a professional", href: "/register/professional" },
      { label: "Register your agency", href: "/register/agency" },
    ],
  },
  {
    title: "Your account",
    links: [
      { label: "Create an account", href: "/register" },
      { label: "Log in", href: "/login" },
      { label: "Reset password", href: "/forgot-password" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-midnight-deep text-ivory">
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-48 h-[34rem] w-[34rem] rounded-full border border-white/[0.055]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-[24rem] w-[24rem] rounded-full border border-white/[0.055]" />

      <Container className="relative">
        <div className="grid gap-12 py-14 sm:py-16 lg:grid-cols-[1.35fr_1fr] lg:gap-20 lg:py-20">
          <div className="max-w-md">
            <div className="inline-flex rounded-2xl bg-white px-5 py-4 shadow-[0_12px_36px_rgba(0,0,0,0.16)]">
              <Logo />
            </div>
            <p className="mt-7 max-w-sm text-sm leading-7 text-mist">
              Discover photographers, filmmakers, editors, studios and creative teams for the moments and ideas that matter.
            </p>
            <Link
              href="/explore"
              className="mt-7 inline-flex min-h-12 items-center gap-3 rounded-full bg-peach px-6 text-sm font-bold text-midnight shadow-lg shadow-black/10 transition-all hover:-translate-y-0.5 hover:bg-peach-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach"
            >
              Explore the marketplace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="mt-6 flex items-center gap-2 text-xs font-medium tracking-wide text-mist/75">
              <Camera className="h-4 w-4 text-peach" aria-hidden="true" />
              Made for creators, studios and storytellers across India
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-7 gap-y-10 sm:grid-cols-3 sm:gap-x-8">
            {FOOTER_GROUPS.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <h2 className="font-display text-[11px] font-extrabold uppercase tracking-[0.17em] text-peach">
                  {group.title}
                </h2>
                <ul className="mt-5 space-y-4">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="group inline-flex items-start gap-1.5 text-sm leading-6 text-mist transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-peach"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 opacity-0 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-mist">
              © {new Date().getFullYear()} {SITE.name}. All rights reserved.
            </p>
            <p className="flex items-center gap-1.5 text-[11px] text-mist/65">
              Built around creativity <Heart className="h-3 w-3 fill-peach text-peach" aria-label="with care" /> {SITE.tagline}
            </p>
          </div>
          <Link
            href="#main"
            className="inline-flex min-h-10 items-center gap-2 self-start rounded-full border border-white/15 px-4 text-xs font-semibold text-mist transition-colors hover:border-peach/60 hover:text-white sm:self-auto"
          >
            Back to top
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </footer>
  );
}
