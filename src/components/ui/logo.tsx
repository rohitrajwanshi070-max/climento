import Link from "next/link";
import { cn } from "@/utils/cn";

/**
 * Temporary wordmark. The official CLIMENTO logo artwork (camera and film strip) replaces this in the
 * branding phase, delivered as SVG/PNG variants under public/logos.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-7 w-7", className)} fill="none">
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="6.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="2.25" className="fill-peach" />
    </svg>
  );
}

export function Logo({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  return (
    <Link
      href="/"
      aria-label="CLIMENTO home"
      className={cn(
        "inline-flex items-center gap-2.5 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach",
        tone === "light" ? "text-ivory" : "text-midnight",
        className,
      )}
    >
      <LogoMark />
      <span className="font-display text-lg font-extrabold tracking-[0.18em]">CLIMENTO</span>
    </Link>
  );
}
