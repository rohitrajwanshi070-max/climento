import Image from "next/image";
import { cn } from "@/utils/cn";

interface Frame {
  label: string;
  className: string;
  tone: string;
  /** Path under /public, e.g. "/images/hero/wedding.jpg". Leave undefined to show the tonal placeholder. */
  image?: string;
}

/**
 * A contact-sheet of three frames. Until real photography is added (drop files into public/images/hero
 * and set `image` below) each frame is a tonal placeholder built from the brand palette.
 */
const FRAMES: readonly Frame[] = [
  { label: "Wedding films", className: "col-span-2 aspect-[16/10]", tone: "from-[#3b2f3a] via-[#252d44] to-[#101C2C]" },
  { label: "Portraits", className: "aspect-[4/5]", tone: "from-[#4a3a34] via-[#2a2f40] to-[#101C2C]" },
  { label: "Product and food", className: "aspect-[4/5]", tone: "from-[#2b3b4a] via-[#222f45] to-[#101C2C]" },
];

export function HeroFrames({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("grid-cols-2 gap-3", className)}>
      {FRAMES.map((frame) => (
        <div
          key={frame.label}
          className={cn(
            "relative overflow-hidden rounded-sm border border-ivory/10 bg-gradient-to-br",
            frame.tone,
            frame.className,
          )}
        >
          {frame.image ? (
            <Image src={frame.image} alt="" fill sizes="(min-width: 1024px) 30vw, 0px" className="object-cover" />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_30%_20%,rgba(233,191,168,0.30),transparent_70%)]" />
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-4 pb-3 pt-10">
            <span className="text-sm font-medium text-ivory">{frame.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
