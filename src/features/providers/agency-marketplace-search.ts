import "server-only";
import { Prisma } from "@prisma/client";
import { formatINR, parseRupees } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export interface AgencyCardData {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  locationLabel: string | null;
  startingPriceLabel: string | null;
  ratingAvg: number;
  ratingCount: number;
  coverImageUrl: string | null;
  logoUrl: string | null;
}

export interface AgencySearchFilters {
  q?: string;
  category?: string;
  state?: string;
  district?: string;
  city?: string;
  sort?: string;
  page?: string;
}

const PAGE_SIZE = 12;

export async function searchMarketplaceAgencies(filters: AgencySearchFilters): Promise<{
  agencies: AgencyCardData[];
  total: number;
  page: number;
  pageCount: number;
}> {
  const page = Math.max(1, Math.min(1000, Number.parseInt(filters.page ?? "1", 10) || 1));
  const q = filters.q?.trim().slice(0, 80);
  const conditions: Prisma.AgencyWhereInput[] = [];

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
      { name: { contains: q, mode: "insensitive" } },
      { tagline: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { services: { some: { status: "PUBLISHED", OR: [
        { title: { contains: q, mode: "insensitive" } },
        { summary: { contains: q, mode: "insensitive" } },
        { category: { name: { contains: q, mode: "insensitive" } } },
      ] } } },
    ],
  });

  const where: Prisma.AgencyWhereInput = {
    isActive: true,
    verificationStatus: "VERIFIED",
    owner: { status: "ACTIVE" },
    ...(filters.category ? { services: { some: { status: "PUBLISHED", category: { slug: filters.category, isActive: true } } } } : {}),
    ...(conditions.length ? { AND: conditions } : {}),
  };

  const orderBy: Prisma.AgencyOrderByWithRelationInput[] =
    filters.sort === "rating" ? [{ ratingAvg: "desc" }, { ratingCount: "desc" }] :
    filters.sort === "newest" ? [{ createdAt: "desc" }] :
    [{ isFeatured: "desc" }, { ratingAvg: "desc" }, { ratingCount: "desc" }];

  const [rows, total] = await Promise.all([
    prisma.agency.findMany({
      where, orderBy, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: {
        id: true, slug: true, name: true, tagline: true, startingPrice: true,
        ratingAvg: true, ratingCount: true, coverImageUrl: true, logoUrl: true,
        baseDistrict: { select: { name: true, state: { select: { name: true } } } },
        baseCity: { select: { name: true, district: { select: { name: true, state: { select: { name: true } } } } } },
      },
    }),
    prisma.agency.count({ where }),
  ]);

  return {
    agencies: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      locationLabel: row.baseCity
        ? `${row.baseCity.name}, ${row.baseCity.district.name}, ${row.baseCity.district.state.name}`
        : row.baseDistrict ? `${row.baseDistrict.name}, ${row.baseDistrict.state.name}` : null,
      startingPriceLabel: row.startingPrice ? formatINR(parseRupees(row.startingPrice.toFixed(2))) : null,
      ratingAvg: Number(row.ratingAvg),
      ratingCount: row.ratingCount,
      coverImageUrl: row.coverImageUrl,
      logoUrl: row.logoUrl,
    })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
