import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { FOOTER_LINKS, SITE, type NavLink } from "@/config/site";

function FooterColumn({ title, links }: { title: string; links: readonly NavLink[] }) {
  return (
    <div>
      <h2 className="font-display text-sm font-bold text-ivory">{title}</h2>
      <ul className="mt-4 space-y-3">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="group inline-flex items-center gap-1 text-sm text-mist transition-colors hover:text-ivory">
              {link.label}
              <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-midnight-deep text-ivory">
      <Container className="grid gap-12 py-14 sm:py-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="inline-block rounded-xl bg-ivory px-5 py-4">
            <Logo />
          </div>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-mist">
            A home for creative talent and the people looking for it. Discover photography, films and production
            services with Climento — {SITE.tagline}.
          </p>
          <Link href="/register" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-peach px-5 text-sm font-bold text-midnight transition-colors hover:bg-peach-soft">
            Get started <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-9 sm:grid-cols-3 lg:col-span-8">
          <FooterColumn title="Explore" links={FOOTER_LINKS.explore} />
          <FooterColumn title="Get started" links={FOOTER_LINKS.getStarted} />
          <FooterColumn title="Help" links={FOOTER_LINKS.support} />
        </div>
      </Container>
      <Container className="flex flex-col gap-2 border-t border-ivory/10 py-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-mist">&copy; {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
        <p className="text-xs text-mist/70">Made for every story worth remembering.</p>
      </Container>
    </footer>
  );
}
