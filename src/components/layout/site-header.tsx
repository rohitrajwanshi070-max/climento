import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS } from "@/config/site";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-midnight/[0.07] bg-ivory/95 shadow-[0_4px_24px_rgba(16,28,44,0.035)] backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] w-full max-w-[1600px] items-center justify-between gap-5 px-4 sm:px-7 lg:px-12">
        <Logo priority />
        <nav aria-label="Primary" className="hidden items-center gap-1 rounded-full border border-midnight/[0.07] bg-white/70 p-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="whitespace-nowrap rounded-full px-4 py-2.5 text-[13px] font-semibold text-midnight/70 transition-colors hover:bg-ivory hover:text-midnight focus-visible:outline focus-visible:outline-2 focus-visible:outline-peach-deep">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">
          <Link href="/login" className="whitespace-nowrap text-sm font-semibold text-midnight/75 transition-colors hover:text-midnight">
            Log in
          </Link>
          <ButtonLink href="/register" variant="dark" className="rounded-full px-6 shadow-sm">
            Create account
          </ButtonLink>
        </div>
        <MobileNav links={NAV_LINKS} />
      </div>
    </header>
  );
}
