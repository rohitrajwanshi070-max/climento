import { cn } from "@/utils/cn";

interface Frame {
  label: string;
  className: string;
  image: string;
  position?: string;
}

const FRAMES: readonly Frame[] = [
  {
    label: "Wedding stories",
    className: "col-span-2 aspect-[16/10]",
    image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1400&q=85",
    position: "center 48%",
  },
  {
    label: "Portraits",
    className: "aspect-[4/5]",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=85",
    position: "center 35%",
  },
  {
    label: "The details",
    className: "aspect-[4/5]",
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=700&q=85",
    position: "center",
  },
];

/** Editorial image collage for the marketplace hero. */
export function HeroFrames({ className }: { className?: string }) {
  return (
    <div aria-label="Wedding, portrait and camera photography" className={cn("grid-cols-2 gap-3", className)}>
      {FRAMES.map((frame, index) => (
        <div
          key={frame.label}
          className={cn(
            "group relative isolate overflow-hidden rounded-2xl border border-white/15 bg-midnight-raised shadow-2xl shadow-black/20",
            frame.className,
          )}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-cover transition-transform duration-700 group-hover:scale-105"
            style={{ backgroundImage: `url("${frame.image}")`, backgroundPosition: frame.position ?? "center" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071527]/80 via-[#071527]/5 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
            <span className="text-sm font-semibold tracking-wide text-white sm:text-base">{frame.label}</span>
            {index === 0 ? <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white backdrop-blur">Made for moments</span> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
