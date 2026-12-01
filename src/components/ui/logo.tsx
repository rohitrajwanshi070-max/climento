import { Montserrat } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { BRAND_MARK } from "@/config/brand";
import { cn } from "@/utils/cn";

// The logo's own typeface. It is loaded here only, not site-wide.
const wordmarkFont = Montserrat({ subsets: ["latin"], weight: ["700", "800"], display: "swap" });

/**
 * Brand colours are set inline on purpose. The logo must look identical wherever it is placed (the footer,
 * for example, sets its own ivory text colour) and must never depend on generated utility classes.
 */
function gradientText(gradient: string): CSSProperties {
  return {
    backgroundImage: gradient,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    WebkitTextFillColor: "transparent",
    color: "transparent",
  };
}

const ORANGE = gradientText("linear-gradient(180deg, #F5A535 0%, #F47E36 55%, #EF6540 100%)");
const BLUE = gradientText("linear-gradient(180deg, #25C4D8 0%, #2597BE 55%, #2672AA 100%)");
const NAVY = gradientText("linear-gradient(165deg, #1D6088 0%, #0B3354 50%, #02152C 100%)");
const TAGLINE: CSSProperties = { color: "#071527" };

interface LogoProps {
  className?: string;
  priority?: boolean;
}

/**
 * CLIMENTO logo: the camera-and-film icon plus the wordmark and tagline set as real text, so the text
 * stays sharp at any size and on any screen. It is drawn for LIGHT backgrounds (the "ento" letters and the
 * tagline are dark navy), so on dark sections place it on an ivory surface.
 */
export function Logo({ className, priority = false }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="CLIMENTO - Click Moment Forever, home"
      className={cn(
        "inline-flex items-center gap-2.5 rounded-sm sm:gap-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach-deep",
        className,
      )}
    >
      <Image
        src={BRAND_MARK.src}
        alt=""
        width={BRAND_MARK.width}
        height={BRAND_MARK.height}
        sizes="96px"
        priority={priority}
        className="h-10 w-auto sm:h-12"
      />
      <span aria-hidden="true" className={cn(wordmarkFont.className, "flex flex-col text-[1.75rem] sm:text-[2rem]")}>
        <span className="block whitespace-nowrap font-extrabold leading-none">
          <span style={ORANGE}>Cli</span>
          <span style={BLUE}>M</span>
          <span style={NAVY}>ento</span>
        </span>
        <span
          className="mt-[0.3em] block whitespace-nowrap text-[0.34em] font-bold uppercase leading-none [text-align-last:justify]"
          style={TAGLINE}
        >
          Click Moment Forever
        </span>
      </span>
    </Link>
  );
}
