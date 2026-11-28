import { cn } from "@/utils/cn";

interface SectionHeadingProps {
  title: string;
  description?: string;
  tone?: "light" | "dark";
  className?: string;
}

/** tone="light" is for ivory backgrounds (dark text); tone="dark" is for navy backgrounds (light text). */
export function SectionHeading({ title, description, tone = "light", className }: SectionHeadingProps) {
  return (
    <div className={cn("max-w-2xl", className)}>
      <h2
        className={cn(
          "text-balance font-display text-3xl font-extrabold tracking-tight sm:text-4xl",
          tone === "light" ? "text-midnight" : "text-ivory",
        )}
      >
        {title}
      </h2>
      {description ? (
        <p className={cn("mt-4 text-lg leading-relaxed", tone === "light" ? "text-slate-600" : "text-mist")}>
          {description}
        </p>
      ) : null}
    </div>
  );
}
