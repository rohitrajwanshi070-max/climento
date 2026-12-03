import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

function Corner({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute h-5 w-5 border-peach transition-all duration-200 motion-reduce:transition-none",
        className,
      )}
    />
  );
}

/**
 * Camera viewfinder corners around its children. When anything inside takes focus the corners close in
 * slightly, like an autofocus lock. This is the one signature motion on the homepage.
 */
export function ViewfinderFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("group relative p-3", className)}>
      <Corner className="left-0 top-0 border-l-2 border-t-2 group-focus-within:left-1 group-focus-within:top-1" />
      <Corner className="right-0 top-0 border-r-2 border-t-2 group-focus-within:right-1 group-focus-within:top-1" />
      <Corner className="bottom-0 left-0 border-b-2 border-l-2 group-focus-within:bottom-1 group-focus-within:left-1" />
      <Corner className="bottom-0 right-0 border-b-2 border-r-2 group-focus-within:bottom-1 group-focus-within:right-1" />
      {children}
    </div>
  );
}
