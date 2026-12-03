import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 50) ?? "";
  if (q.length < 2) return NextResponse.json({ locations: [] });

  try {
    const rows = await prisma.city.findMany({
      where: {
        name: { contains: q, mode: "insensitive" },
        district: { state: { country: { code: "IN" } } },
      },
      orderBy: [{ name: "asc" }],
      take: 8,
      select: {
        name: true,
        slug: true,
        district: { select: { name: true, slug: true, state: { select: { name: true, slug: true } } } },
      },
    });
    return NextResponse.json({
      locations: rows.map((city) => ({
        city: city.name,
        citySlug: city.slug,
        district: city.district.name,
        districtSlug: city.district.slug,
        state: city.district.state.name,
        stateSlug: city.district.state.slug,
        label: `${city.name}, ${city.district.name}, ${city.district.state.name}`,
      })),
    }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch (error) {
    console.error("[marketplace] location suggestions failed", error);
    return NextResponse.json({ locations: [] }, { status: 200 });
  }
}
