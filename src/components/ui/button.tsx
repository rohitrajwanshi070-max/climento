import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

export type ButtonVariant = "primary" | "dark" | "outlineLight" | "outlineDark";
export type ButtonSize = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach " +
  "disabled:pointer-events-none disabled:opacity-50";

const sizes: Record<ButtonSize, string> = {
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-7 text-base",
};

const variants: Record<ButtonVariant, string> = {
  primary: "bg-peach text-midnight hover:bg-peach-soft",
  dark: "bg-midnight text-ivory hover:bg-midnight-raised",
  outlineLight: "border border-ivory/30 text-ivory hover:border-ivory/70",
  outlineDark: "border border-midnight/25 text-midnight hover:border-midnight/60",
};

interface StyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export function buttonStyles({ variant = "primary", size = "md", className }: StyleOptions = {}): string {
  return cn(base, sizes[size], variants[variant], className);
}

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & StyleOptions) {
  return <button className={buttonStyles({ variant, size, className })} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & StyleOptions) {
  return <Link className={buttonStyles({ variant, size, className })} {...props} />;
}
