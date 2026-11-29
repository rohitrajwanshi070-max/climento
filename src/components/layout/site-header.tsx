import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS } from "@/config/site";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-midnight/10 bg-ivory/95 backdrop-blur">
      {/* Full width on purpose: the logo sits at the left edge instead of the centred page column. */}
      <div className="flex h-16 w-full items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
        <Logo priority />

        <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex xl:gap-8">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap text-sm font-medium text-midnight/75 transition-colors hover:text-midnight"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-4 lg:flex">
          <Link href="/login" className="whitespace-nowrap text-sm font-medium text-midnight/75 transition-colors hover:text-midnight">
            Log in
          </Link>
          <ButtonLink href="/register/professional" variant="dark" className="focus-visible:outline-midnight">
            Join as a professional
          </ButtonLink>
        </div>

        <MobileNav links={NAV_LINKS} />
      </div>
    </header>
  );
}
