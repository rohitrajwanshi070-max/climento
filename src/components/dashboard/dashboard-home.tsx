import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Bell, LifeBuoy, LogOut, Settings, ShieldCheck } from "lucide-react";
import { logoutAction } from "@/features/auth/actions";
import { Logo } from "@/components/ui/logo";
import { Container } from "@/components/ui/container";

interface DashboardHomeProps {
  roleLabel: string;
  heading: string;
  description: string;
  nextStepTitle: string;
  nextStepDescription: string;
  showExploreLink?: boolean;
  children?: ReactNode;
}

export function DashboardHome({
  roleLabel,
  heading,
  description,
  nextStepTitle,
  nextStepDescription,
  showExploreLink = false,
  children,
}: DashboardHomeProps) {
  return (
    <div className="min-h-screen bg-ivory">
      <header className="border-b border-midnight/10 bg-white">
        <Container className="flex min-h-[5.25rem] items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/support" aria-label="Support" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/15 px-3 text-sm font-semibold text-midnight transition-colors hover:border-midnight/40 hover:bg-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach">
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Support</span>
            </Link>
            <Link href="/notifications" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/15 px-3 text-sm font-semibold text-midnight transition-colors hover:border-midnight/40 hover:bg-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach">
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Notifications</span>
            </Link>
            <Link href="/account" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/15 px-3 text-sm font-semibold text-midnight transition-colors hover:border-midnight/40 hover:bg-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach">
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Account</span>
            </Link>
            <span className="hidden rounded-full border border-midnight/10 bg-ivory px-3 py-1.5 text-xs font-bold text-midnight sm:inline-flex">{roleLabel}</span>
            <form action={logoutAction}>
              <button type="submit" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/15 px-4 text-sm font-semibold text-midnight transition-colors hover:border-midnight/40 hover:bg-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach">
                <LogOut className="h-4 w-4" aria-hidden="true" /><span>Log out</span>
              </button>
            </form>
          </div>
        </Container>
      </header>
      <main>
        <Container className="py-12 sm:py-16">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-peach-deep"><ShieldCheck className="h-4 w-4" aria-hidden="true" />{roleLabel} workspace</p>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-midnight sm:text-4xl">{heading}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">{description}</p>
          </div>
          {children ?? (
            <section className="mt-10 max-w-4xl rounded-[1.75rem] border border-midnight/10 bg-white p-6 shadow-[0_16px_50px_rgba(16,28,44,0.06)] sm:p-9">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Your next step</p>
              <h2 className="mt-3 font-display text-xl font-extrabold text-midnight sm:text-2xl">{nextStepTitle}</h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">{nextStepDescription}</p>
              {showExploreLink ? <Link href="/explore" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-midnight px-5 text-sm font-bold text-white transition-colors hover:bg-midnight-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach">Explore services <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link> : null}
            </section>
          )}
          <p className="mt-8 text-xs leading-6 text-slate-500">CLIMENTO · Click Memory Forever</p>
        </Container>
      </main>
    </div>
  );
}
