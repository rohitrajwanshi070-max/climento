import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS } from "@/config/site";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-midnight/10 bg-ivory/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] w-full max-w-[1600px] items-center justify-between gap-5 px-4 sm:px-7 lg:px-12">
        <Logo priority />

        <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex xl:gap-8">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap text-sm font-semibold text-midnight/70 transition-colors hover:text-peach-deep"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-5 lg:flex">
          <Link href="/login" className="whitespace-nowrap text-sm font-semibold text-midnight/75 transition-colors hover:text-midnight">
            Log in
          </Link>
          <ButtonLink href="/register/professional" variant="dark" className="rounded-full px-6 focus-visible:outline-midnight">
            Join as a professional
          </ButtonLink>
        </div>

        <MobileNav links={NAV_LINKS} />
      </div>
    </header>
  );
}
