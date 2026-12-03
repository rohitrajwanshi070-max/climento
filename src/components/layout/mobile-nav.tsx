"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Menu, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import type { NavLink } from "@/config/site";

export function MobileNav({ links }: { links: readonly NavLink[] }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full text-midnight transition-colors hover:bg-midnight/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-midnight"
      >
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
      </button>

      {open ? (
        <div id={panelId} className="absolute inset-x-0 top-full border-b border-midnight/10 bg-ivory px-5 pb-6 pt-3 shadow-xl">
          <nav aria-label="Mobile">
            <ul className="divide-y divide-midnight/10">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center py-3 text-base font-semibold text-midnight">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-5 grid gap-3">
            <ButtonLink href="/register" variant="dark" size="lg" onClick={() => setOpen(false)}>
              Create a customer account
            </ButtonLink>
            <ButtonLink href="/register/professional" variant="primary" size="lg" onClick={() => setOpen(false)}>
              Join as a professional
            </ButtonLink>
            <ButtonLink href="/login" variant="outlineDark" size="lg" onClick={() => setOpen(false)}>
              Log in
            </ButtonLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
