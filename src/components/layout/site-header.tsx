import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS } from "@/config/site";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ivory/10 bg-midnight-deep/90 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Logo tone="light" />

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-ivory/80 transition-colors hover:text-ivory"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-4 md:flex">
          <Link href="/login" className="text-sm font-medium text-ivory/80 transition-colors hover:text-ivory">
            Log in
          </Link>
          <ButtonLink href="/register/professional">Join as a professional</ButtonLink>
        </div>

        <MobileNav links={NAV_LINKS} />
      </Container>
    </header>
  );
}
