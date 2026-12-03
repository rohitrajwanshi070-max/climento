import "server-only";
import type { Prisma } from "@prisma/client";
import { formatINR, parseRupees } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type { ProviderCardData } from "./types";

const cardSelect = {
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
} satisfies Prisma.ProviderSelect;

type CardRow = Prisma.ProviderGetPayload<{ select: typeof cardSelect }>;

/** Only verified, active providers with an active account are ever shown publicly. */
const publiclyListed = {
  isActive: true,
  verificationStatus: "VERIFIED",
  user: { status: "ACTIVE" },
} satisfies Prisma.ProviderWhereInput;

function toCard(row: CardRow): ProviderCardData {
  return {
    id: row.id,
    slug: row.slug,
    displayName: row.displayName,
    headline: row.headline,
    type: row.type,
    verified: row.verificationStatus === "VERIFIED",
    ratingAvg: Number(row.ratingAvg),
    ratingCount: row.ratingCount,
    startingPriceLabel: row.startingPrice ? formatINR(parseRupees(row.startingPrice.toFixed(2))) : null,
    locationLabel: row.baseDistrict ? `${row.baseDistrict.name}, ${row.baseDistrict.state.name}` : null,
    coverImageUrl: row.coverImageUrl,
  };
}

export async function getFeaturedProviders(limit = 6): Promise<ProviderCardData[]> {
  try {
    const rows = await prisma.provider.findMany({
      where: { ...publiclyListed, isFeatured: true },
      orderBy: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
      take: limit,
      select: cardSelect,
    });
    return rows.map(toCard);
  } catch (error) {
    console.error("[providers] failed to load featured providers", error);
    return [];
  }
}

export async function getTopRatedProviders(limit = 6): Promise<ProviderCardData[]> {
  try {
    const rows = await prisma.provider.findMany({
      where: { ...publiclyListed, ratingCount: { gte: 1 } },
      orderBy: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
      take: limit,
      select: cardSelect,
    });
    return rows.map(toCard);
  } catch (error) {
    console.error("[providers] failed to load top-rated providers", error);
    return [];
  }
}
