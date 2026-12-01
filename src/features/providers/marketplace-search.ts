import "server-only";
import { Prisma } from "@prisma/client";
import { formatINR, parseRupees } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type { ProviderCardData } from "./types";

export interface MarketplaceFilters {
  q?: string;
  category?: string;
  state?: string;
  district?: string;
  city?: string;
  type?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  page?: string;
}

const PAGE_SIZE = 12;
const providerTypes = ["PHOTOGRAPHER", "VIDEOGRAPHER", "CINEMATOGRAPHER", "FREELANCER", "STUDIO", "EQUIPMENT_RENTAL", "VIDEO_EDITOR", "PRODUCTION_PROFESSIONAL"] as const;

function safePrice(value: string | undefined): Prisma.Decimal | undefined {
  if (!value || !/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) return undefined;
  return new Prisma.Decimal(value);
}

export async function getMarketplaceLocations(stateSlug?: string) {
  const [states, districts] = await Promise.all([
    prisma.state.findMany({ where: { country: { code: "IN" } }, orderBy: { name: "asc" }, select: { name: true, slug: true } }),
    stateSlug
      ? prisma.district.findMany({ where: { state: { slug: stateSlug, country: { code: "IN" } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } })
      : Promise.resolve([]),
  ]);
  return { states, districts };
}

export async function searchMarketplaceProviders(filters: MarketplaceFilters): Promise<{
  providers: ProviderCardData[];
  total: number;
  page: number;
  pageCount: number;
}> {
  const page = Math.max(1, Math.min(1000, Number.parseInt(filters.page ?? "1", 10) || 1));
  const q = filters.q?.trim().slice(0, 80);
  const minPrice = safePrice(filters.minPrice);
  const maxPrice = safePrice(filters.maxPrice);
  const type = providerTypes.find((candidate) => candidate === filters.type);

  const conditions: Prisma.ProviderWhereInput[] = [];
  if (filters.state) conditions.push({
    OR: [
      { baseDistrict: { state: { slug: filters.state } } },
      { baseCity: { district: { state: { slug: filters.state } } } },
      { serviceAreas: { some: { state: { slug: filters.state } } } },
    ],
  });
  if (filters.district) conditions.push({
    OR: [
      { baseDistrict: { slug: filters.district, ...(filters.state ? { state: { slug: filters.state } } : {}) } },
      { baseCity: { district: { slug: filters.district, ...(filters.state ? { state: { slug: filters.state } } : {}) } } },
      { serviceAreas: { some: { district: { slug: filters.district, ...(filters.state ? { state: { slug: filters.state } } : {}) } } } },
    ],
  });
  if (filters.city?.trim()) {
    const city = filters.city.trim().slice(0, 60);
    conditions.push({
      OR: [
        { baseCity: { name: { contains: city, mode: "insensitive" } } },
        { serviceAreas: { some: { city: { name: { contains: city, mode: "insensitive" } } } } },
      ],
    });
  }
  if (q) conditions.push({
    OR: [
      { displayName: { contains: q, mode: "insensitive" } },
      { headline: { contains: q, mode: "insensitive" } },
      { bio: { contains: q, mode: "insensitive" } },
      { services: { some: { status: "PUBLISHED", OR: [{ title: { contains: q, mode: "insensitive" } }, { summary: { contains: q, mode: "insensitive" } }, { category: { name: { contains: q, mode: "insensitive" } } }] } } },
    ],
  });

  const where: Prisma.ProviderWhereInput = {
    isActive: true,
    verificationStatus: "VERIFIED",
    user: { status: "ACTIVE" },
    ...(type ? { type } : {}),
    ...(filters.category ? { services: { some: { status: "PUBLISHED", category: { slug: filters.category, isActive: true } } } } : {}),
    ...(minPrice || maxPrice ? { startingPrice: { ...(minPrice ? { gte: minPrice } : {}), ...(maxPrice ? { lte: maxPrice } : {}) } } : {}),
    ...(conditions.length ? { AND: conditions } : {}),
  };

  const orderBy: Prisma.ProviderOrderByWithRelationInput[] =
    filters.sort === "price_low" ? [{ startingPrice: "asc" }, { ratingAvg: "desc" }] :
    filters.sort === "price_high" ? [{ startingPrice: "desc" }, { ratingAvg: "desc" }] :
    filters.sort === "newest" ? [{ createdAt: "desc" }] :
    filters.sort === "rating" ? [{ ratingAvg: "desc" }, { ratingCount: "desc" }] :
    [{ isFeatured: "desc" }, { ratingAvg: "desc" }, { ratingCount: "desc" }];

  const [rows, total] = await Promise.all([
    prisma.provider.findMany({
      where, orderBy, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: {
        id: true, slug: true, displayName: true, headline: true, type: true,
        verificationStatus: true, ratingAvg: true, ratingCount: true, startingPrice: true, coverImageUrl: true,
        baseDistrict: { select: { name: true, state: { select: { name: true } } } },
        baseCity: {\n          select: {\n            name: true,\n            district: { select: { name: true, state: { select: { name: true } } } },\n          },\n        },
      },
    }),
    prisma.provider.count({ where }),
  ]);

  const providers: ProviderCardData[] = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    displayName: row.displayName,
    headline: row.headline,
    type: row.type,
    verified: row.verificationStatus === "VERIFIED",
    ratingAvg: Number(row.ratingAvg),
    ratingCount: row.ratingCount,
    startingPriceLabel: row.startingPrice ? formatINR(parseRupees(row.startingPrice.toFixed(2))) : null,
    locationLabel: row.baseCity
      ? `${row.baseCity.name}, ${row.baseCity.district.name}, ${row.baseCity.district.state.name}`
      : row.baseDistrict ? `${row.baseDistrict.name}, ${row.baseDistrict.state.name}` : null,
    coverImageUrl: row.coverImageUrl,
  }));

  return { providers, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}
