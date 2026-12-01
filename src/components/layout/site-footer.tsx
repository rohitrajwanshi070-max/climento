import Link from "next/link";
import { ArrowRight, ArrowUpRight, ArrowUp, Camera, Heart } from "lucide-react";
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
      <Container className="relative">
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 pb-14 pt-24 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-12 sm:pb-16 sm:pt-28 lg:grid-cols-[14rem_minmax(15rem,1.35fr)_repeat(3,minmax(0,1fr))] lg:items-start lg:gap-x-8 lg:gap-y-0 lg:pt-32 xl:grid-cols-[15rem_minmax(16rem,1.4fr)_repeat(3,minmax(0,1fr))] xl:gap-x-10">
          <div className="flex items-start sm:col-span-2 lg:col-span-1">
            <div className="relative z-10 mt-1 inline-flex w-fit max-w-full items-center rounded-2xl bg-white px-4 py-3 shadow-sm">
              <Logo className="shrink-0" tone="default" />
            </div>
          </div>

          <div className="max-w-[25rem]">
            <p className="text-sm leading-7 text-mist">
              Discover photographers, filmmakers, editors, studios and creative teams for the moments and ideas that matter.
            </p>
            <Link
              href="/explore"
              className="mt-6 inline-flex min-h-11 items-center gap-2.5 rounded-full bg-peach px-5 text-sm font-bold text-midnight transition-colors hover:bg-peach-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach"
            >
              Explore the marketplace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-mist/80">
              <Camera className="mt-0.5 h-4 w-4 shrink-0 text-peach" aria-hidden="true" />
              <span>Made for creators, studios and storytellers across India</span>
            </p>
          </div>

          {FOOTER_GROUPS.map((group) => (
            <nav key={group.title} aria-label={group.title} className="min-w-0">
              <h2 className="max-w-full font-display text-[11px] font-extrabold uppercase leading-5 tracking-[0.12em] text-peach">
                {group.title}
              </h2>
              <ul className="mt-4 space-y-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group inline-flex max-w-full items-start gap-1.5 text-sm leading-6 text-mist transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-peach"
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

        <div className="flex flex-col gap-4 border-t border-white/10 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-mist">
              © {new Date().getFullYear()} {SITE.name}. All rights reserved.
            </p>
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-mist/65">
              Built around creativity
              <Heart className="h-3 w-3 fill-peach text-peach" aria-label="with care" />
              <span>{SITE.tagline}</span>
            </p>
          </div>
          <Link
            href="#main"
            className="inline-flex min-h-10 items-center gap-2 self-start rounded-full border border-white/15 px-4 text-xs font-semibold text-mist transition-colors hover:border-peach/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach sm:self-auto"
          >
            Back to top
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </footer>
  );
}
