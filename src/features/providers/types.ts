import type { ProviderTypeKey } from "@/constants/providers";

/** Everything a provider card needs, already formatted. Plain values only, safe to pass to client components. */
export interface ProviderCardData {
  id: string;
  slug: string;
  displayName: string;
  headline: string | null;
  type: ProviderTypeKey;
  verified: boolean;
  ratingAvg: number;
  ratingCount: number;
  startingPriceLabel: string | null;
  locationLabel: string | null;
  coverImageUrl: string | null;
}
