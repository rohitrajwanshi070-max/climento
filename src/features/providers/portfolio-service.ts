import "server-only";
import { prisma } from "@/lib/prisma";
import { slugifyOr } from "@/lib/slug";
import type { z } from "zod";
import { portfolioSchema } from "./portfolio-schemas";

type PortfolioInput = z.infer<typeof portfolioSchema>;

export async function listProviderPortfolios(userId: string) {
  const provider = await prisma.provider.findUnique({ where: { userId }, select: { id: true } });
  if (!provider) return [];
  return prisma.portfolio.findMany({
    where: { providerId: provider.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: {
      id: true, title: true, slug: true, description: true, eventDate: true, isPublished: true, createdAt: true,
      assets: { where: { status: "READY" }, orderBy: { sortOrder: "asc" }, select: { id: true, type: true, publicUrl: true, thumbnailKey: true, altText: true, caption: true, sizeBytes: true } },
    },
  });
}

async function uniquePortfolioSlug(providerId: string, title: string, excludeId?: string) {
  const base = slugifyOr(title, "portfolio").slice(0, 60);
  let candidate = base;
  let suffix = 1;
  while (true) {
    const found = await prisma.portfolio.findFirst({ where: { providerId, slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } });
    if (!found) return candidate;
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
}

export async function createProviderPortfolio(userId: string, input: PortfolioInput) {
  const provider = await prisma.provider.findUnique({ where: { userId }, select: { id: true } });
  if (!provider) return { ok: false as const, error: "Professional profile not found." };
  const slug = await uniquePortfolioSlug(provider.id, input.title);
  await prisma.portfolio.create({
    data: { providerId: provider.id, title: input.title, slug, description: input.description || null, eventDate: input.eventDate ? new Date(`${input.eventDate}T00:00:00.000Z`) : null },
  });
  return { ok: true as const };
}

export async function updateProviderPortfolio(userId: string, portfolioId: string, input: PortfolioInput) {
  const portfolio = await prisma.portfolio.findFirst({ where: { id: portfolioId, provider: { userId } }, select: { id: true, providerId: true } });
  if (!portfolio || !portfolio.providerId) return { ok: false as const, error: "Portfolio project not found." };
  const slug = await uniquePortfolioSlug(portfolio.providerId, input.title, portfolio.id);
  await prisma.portfolio.update({
    where: { id: portfolio.id },
    data: { title: input.title, slug, description: input.description || null, eventDate: input.eventDate ? new Date(`${input.eventDate}T00:00:00.000Z`) : null },
  });
  return { ok: true as const };
}

export async function deleteProviderPortfolio(userId: string, portfolioId: string) {
  const portfolio = await prisma.portfolio.findFirst({ where: { id: portfolioId, provider: { userId } }, select: { id: true } });
  if (!portfolio) return { ok: false as const, error: "Portfolio project not found." };
  await prisma.portfolio.delete({ where: { id: portfolio.id } });
  return { ok: true as const };
}

export async function setProviderPortfolioPublished(userId: string, portfolioId: string, isPublished: boolean) {
  const portfolio = await prisma.portfolio.findFirst({ where: { id: portfolioId, provider: { userId } }, select: { id: true } });
  if (!portfolio) return { ok: false as const, error: "Portfolio project not found." };
  if (isPublished) {
    const count = await prisma.mediaAsset.count({ where: { portfolioId, owner: { id: userId }, status: "READY" } });
    if (count === 0) return { ok: false as const, error: "Add at least one ready public photo or video before publishing this project." };
  }
  await prisma.$transaction([
    prisma.portfolio.update({ where: { id: portfolio.id }, data: { isPublished } }),
    prisma.mediaAsset.updateMany({ where: { portfolioId: portfolio.id, status: "READY" }, data: { visibility: isPublished ? "PUBLIC" : "PRIVATE" } }),
  ]);
  return { ok: true as const };
}
