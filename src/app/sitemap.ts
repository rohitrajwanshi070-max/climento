import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";
import { prisma } from "@/lib/prisma";

/**
 * Build the public sitemap from currently visible marketplace records.
 * Private dashboards and unverified/inactive profiles are never exposed here.
 * If the database is temporarily unavailable, keep the homepage sitemap valid.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const homepage: MetadataRoute.Sitemap = [
    { url: SITE.url, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
  ];

  try {
    const [providers, agencies, services] = await Promise.all([
      prisma.provider.findMany({
        where: {
          isActive: true,
          verificationStatus: "VERIFIED",
          user: { status: "ACTIVE" },
        },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 10_000,
      }),
      prisma.agency.findMany({
        where: {
          isActive: true,
          verificationStatus: "VERIFIED",
          owner: { status: "ACTIVE" },
        },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 10_000,
      }),
      prisma.service.findMany({
        where: {
          status: "PUBLISHED",
          category: { isActive: true },
          OR: [
            { provider: { isActive: true, verificationStatus: "VERIFIED", user: { status: "ACTIVE" } } },
            { agency: { isActive: true, verificationStatus: "VERIFIED", owner: { status: "ACTIVE" } } },
          ],
        },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 10_000,
      }),
    ]);

    return [
      ...homepage,
      ...providers.map((provider) => ({
        url: `${SITE.url}/providers/${provider.slug}`,
        lastModified: provider.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...agencies.map((agency) => ({
        url: `${SITE.url}/agencies/${agency.slug}`,
        lastModified: agency.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...services.map((service) => ({
        url: `${SITE.url}/services/${service.slug}`,
        lastModified: service.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
    ];
  } catch {
    // Keep robots.txt's sitemap target available during a database outage.
    return homepage;
  }
}
