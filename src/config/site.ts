export const SITE = {
  name: "CLIMENTO",
  tagline: "Creative Professionals. One Marketplace.",
  description:
    "Book photographers, videographers, editors and equipment rental across India. Launching in Bihar and Jharkhand.",
  url: (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  locale: "en_IN",
  launchRegion: "Bihar and Jharkhand",
} as const;

export interface NavLink {
  label: string;
  href: string;
}

/** Anchors on the homepage, so they work from every page. */
export const NAV_LINKS: readonly NavLink[] = [
  { label: "Categories", href: "/#categories" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "For professionals", href: "/#for-professionals" },
  { label: "FAQ", href: "/#faq" },
];

export const FOOTER_LINKS = {
  marketplace: [
    { label: "Browse categories", href: "/#categories" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "FAQ", href: "/#faq" },
  ],
  professionals: [
    { label: "Join as a professional", href: "/register/professional" },
    { label: "Register an agency", href: "/register/agency" },
    { label: "Log in", href: "/login" },
  ],
  company: [
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "Privacy policy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
    { label: "Refund policy", href: "/refund-policy" },
    { label: "Cancellation policy", href: "/cancellation-policy" },
  ],
} as const satisfies Record<string, readonly NavLink[]>;
