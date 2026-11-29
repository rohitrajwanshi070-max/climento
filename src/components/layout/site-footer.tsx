import Link from "next/link";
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
            <Link href={link.href} className="text-sm text-mist transition-colors hover:text-ivory">
              {link.label}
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
      <Container className="grid gap-12 py-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          {/* The logo is drawn for light backgrounds, so it sits on an ivory plate in the dark footer. */}
          <div className="inline-block rounded-lg bg-ivory px-5 py-4">
            <Logo />
          </div>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-mist">
            {SITE.tagline} Launching in {SITE.launchRegion}, built to cover all of India.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-7">
          <FooterColumn title="Marketplace" links={FOOTER_LINKS.marketplace} />
          <FooterColumn title="Professionals" links={FOOTER_LINKS.professionals} />
          <FooterColumn title="Company" links={FOOTER_LINKS.company} />
        </div>
      </Container>
      <Container className="border-t border-ivory/10 py-6">
        <p className="text-xs text-mist">&copy; {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
      </Container>
    </footer>
  );
}
