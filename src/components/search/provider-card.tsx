import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Heart, Star, Scale } from "lucide-react";
import { saveProviderAction, removeProviderAction } from "@/features/customer/favourite-actions";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import type { ProviderCardData } from "@/features/providers/types";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();
}

export function ProviderCard({ provider, canSave = false, isSaved = false, showLoginPrompt = false }: { provider: ProviderCardData; canSave?: boolean; isSaved?: boolean; showLoginPrompt?: boolean }) {
  const typeLabel = PROVIDER_TYPE_LABELS[provider.type];

  return (
    <article className="overflow-hidden rounded-xl border border-midnight/10 bg-white">
      <Link
        href={`/providers/${provider.slug}`}
        className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach-deep"
      >
        <div className="relative aspect-[4/3] bg-gradient-to-br from-midnight-raised to-midnight">
          {provider.coverImageUrl ? (
            <Image
              src={provider.coverImageUrl}
              alt={`Work by ${provider.displayName}`}
              fill
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
              className="object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="absolute inset-0 grid place-items-center font-display text-4xl font-extrabold text-peach/80"
            >
              {initialsOf(provider.displayName)}
            </span>
          )}
        </div>

        <div className="p-5">
          <h3 className="flex items-center gap-1.5 font-display text-lg font-bold text-midnight">
            {provider.displayName}
            {provider.verified ? (
              <BadgeCheck className="h-5 w-5 shrink-0 text-peach-deep" aria-label="Verified professional" />
            ) : null}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {typeLabel}
            {provider.locationLabel ? ` in ${provider.locationLabel}` : ""}
          </p>
          {provider.headline ? <p className="mt-3 line-clamp-2 text-sm text-slate-700">{provider.headline}</p> : null}

          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-1.5 text-midnight">
              <Star className="h-4 w-4 fill-peach-deep text-peach-deep" aria-hidden="true" />
              {provider.ratingCount > 0 ? `${provider.ratingAvg.toFixed(1)} (${provider.ratingCount})` : "New"}
            </span>
            {provider.startingPriceLabel ? (
              <span className="text-slate-600">
                From <strong className="font-semibold text-midnight">{provider.startingPriceLabel}</strong>
              </span>
            ) : null}
          </div>
        </div>
      </Link>
      <div className="flex flex-wrap items-center gap-2 border-t border-midnight/10 px-5 py-3">\n        <Link href={`/compare?providers=${encodeURIComponent(provider.slug)}`} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-midnight/15 px-4 text-xs font-bold text-midnight transition-colors hover:border-peach-deep hover:bg-ivory"><Scale className="h-4 w-4" aria-hidden="true" /> Compare</Link>\n      </div>\n      {canSave ? (
        <form action={isSaved ? removeProviderAction : saveProviderAction} className="border-t border-midnight/10 px-5 py-3">
          <input type="hidden" name="providerId" value={provider.id} />
          <button type="submit" className="inline-flex min-h-9 items-center gap-2 rounded-full border border-midnight/15 px-4 text-xs font-bold text-midnight transition-colors hover:border-peach-deep hover:bg-ivory">
            <Heart className={`h-4 w-4 ${isSaved ? "fill-peach-deep text-peach-deep" : ""}`} aria-hidden="true" />
            {isSaved ? "Remove from saved" : "Save professional"}
          </button>
        </form>
      ) : showLoginPrompt ? (
        <div className="border-t border-midnight/10 px-5 py-3">
          <Link href="/login?next=%2Fexplore" className="inline-flex min-h-9 items-center gap-2 text-xs font-bold text-midnight hover:text-peach-deep">
            <Heart className="h-4 w-4" aria-hidden="true" /> Sign in to save
          </Link>
        </div>
      ) : null}
    </article>
  );
}
