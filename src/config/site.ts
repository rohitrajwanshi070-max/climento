export const SITE = {
  name: "CLIMENTO",
  tagline: "Click Memory Forever",
  description:
    "Discover creative services and connect with photographers, filmmakers, editors, studios and production professionals across India.",
  url: (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  locale: "en_IN",
  launchRegion: "India",
} as const;

export interface NavLink {
  label: string;
  href: string;
}

/** Every navigation destination below exists in the current application. */
export const NAV_LINKS: readonly NavLink[] = [
  { label: "Explore services", href: "/explore" },
  { label: "Agencies & studios", href: "/agencies" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "For professionals", href: "/#for-professionals" },
  { label: "FAQs", href: "/#faq" },
];

export const FOOTER_LINKS = {
  explore: [
    { label: "All services", href: "/explore" },
    { label: "Photography", href: "/explore?category=wedding" },
    { label: "Videography", href: "/explore?category=wedding-films" },
    { label: "Editing and post-production", href: "/explore?category=video-editing" },
    { label: "How it works", href: "/#how-it-works" },
  ],
  getStarted: [
    { label: "Create a customer account", href: "/register" },
    { label: "Join as a professional", href: "/register/professional" },
    { label: "Register an agency", href: "/register/agency" },
    { label: "Log in", href: "/login" },
  ],
  support: [
    { label: "Frequently asked questions", href: "/#faq" },
    { label: "Forgot your password?", href: "/forgot-password" },
    { label: "Back to top", href: "/#main" },
  ],
} as const satisfies Record<string, readonly NavLink[]>;
