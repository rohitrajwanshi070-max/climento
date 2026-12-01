import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-midnight sm:text-3xl">{title}</h1>
      {subtitle ? <p className="mt-2 leading-relaxed text-slate-600">{subtitle}</p> : null}
      <div className="mt-6">{children}</div>
      {footer ? <div className="mt-6 border-t border-midnight/10 pt-5 text-sm text-slate-600">{footer}</div> : null}
    </div>
  );
}
