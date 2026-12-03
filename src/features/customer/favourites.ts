import "server-only";
import { prisma } from "@/lib/prisma";
import { formatINR, parseRupees } from "@/lib/money";
import type { ProviderCardData } from "@/features/providers/types";

const providerCardSelect = {
  id: true,
  slug: true,
  displayName: true,
  headline: true,
  type: true,
  verificationStatus: true,
  ratingAvg: true,
  ratingCount: true,
  startingPrice: true,
  coverImageUrl: true,
  baseDistrict: { select: { name: true, state: { select: { name: true } } } },
  baseCity: { select: { name: true, district: { select: { name: true, state: { select: { name: true } } } } } },
} as const;

function toCard(provider: {
  id: string; slug: string; displayName: string; headline: string | null; type: ProviderCardData["type"];
  verificationStatus: string; ratingAvg: { toString(): string }; ratingCount: number;
  startingPrice: { toFixed(digits: number): string } | null; coverImageUrl: string | null;
  baseDistrict: { name: string; state: { name: string } } | null;
  baseCity: { name: string; district: { name: string; state: { name: string } } } | null;
}): ProviderCardData {
  return {
    id: provider.id,
    slug: provider.slug,
    displayName: provider.displayName,
    headline: provider.headline,
    type: provider.type,
    verified: provider.verificationStatus === "VERIFIED",
    ratingAvg: Number(provider.ratingAvg.toString()),
    ratingCount: provider.ratingCount,
    startingPriceLabel: provider.startingPrice ? formatINR(parseRupees(provider.startingPrice.toFixed(2))) : null,
    locationLabel: provider.baseCity
      ? `${provider.baseCity.name}, ${provider.baseCity.district.name}, ${provider.baseCity.district.state.name}`
      : provider.baseDistrict ? `${provider.baseDistrict.name}, ${provider.baseDistrict.state.name}` : null,
    coverImageUrl: provider.coverImageUrl,
  };
}

const visibleProviderWhere = {
  isActive: true,
  verificationStatus: "VERIFIED" as const,
  user: { status: "ACTIVE" as const },
};

export async function getSavedProviderIds(userId: string): Promise<string[]> {
  const rows = await prisma.favourite.findMany({
    where: { userId, providerId: { not: null }, provider: visibleProviderWhere },
    select: { providerId: true },
  });
  return rows.flatMap((row) => row.providerId ? [row.providerId] : []);
}

export async function getSavedProviders(userId: string): Promise<ProviderCardData[]> {
  const rows = await prisma.favourite.findMany({
    where: { userId, providerId: { not: null }, provider: visibleProviderWhere },
    orderBy: { createdAt: "desc" },
    select: { provider: { select: providerCardSelect } },
  });
  return rows.flatMap((row) => row.provider ? [toCard(row.provider)] : []);
}


export async function getSavedAgencies(userId: string) {
  const rows = await prisma.favourite.findMany({
    where: {
      userId,
      agencyId: { not: null },
      agency: { isActive: true, verificationStatus: "VERIFIED", owner: { status: "ACTIVE" } },
    },
    orderBy: { createdAt: "desc" },
    select: {
      agency: {
        select: {
          id: true, slug: true, name: true, tagline: true, coverImageUrl: true,
          ratingAvg: true, ratingCount: true, startingPrice: true,
          baseDistrict: { select: { name: true, state: { select: { name: true } } } },
          baseCity: { select: { name: true, district: { select: { name: true, state: { select: { name: true } } } } } },
        },
      },
    },
  });
  return rows.flatMap(({ agency }) => agency ? [{
    ...agency,
    ratingAvg: Number(agency.ratingAvg.toString()),
    startingPriceLabel: agency.startingPrice
      ? formatINR(parseRupees(agency.startingPrice.toFixed(2)))
      : null,
    locationLabel: agency.baseCity
      ? `${agency.baseCity.name}, ${agency.baseCity.district.name}, ${agency.baseCity.district.state.name}`
      : agency.baseDistrict ? `${agency.baseDistrict.name}, ${agency.baseDistrict.state.name}` : null,
  }] : []);
}
