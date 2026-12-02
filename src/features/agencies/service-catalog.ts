import "server-only";
import { prisma } from "@/lib/prisma";
import { agencyMemberCan } from "@/lib/permissions";
import { slugifyOr } from "@/lib/slug";
import { parseRupees, toDecimalString } from "@/lib/money";
import { providerPackageSchema, providerServiceSchema, providerServiceIdSchema } from "@/features/providers/service-catalog-schemas";
import type { z } from "zod";

async function agencyFor(userId: string) {
  const agency = await prisma.agency.findFirst({
    where: { isActive: true, OR: [{ ownerId: userId }, { members: { some: { userId, status: "ACTIVE" } } }] },
    select: { id: true, ownerId: true, members: { where: { userId, status: "ACTIVE" }, select: { role: true, status: true, permissions: true }, take: 1 } },
  });
  if (!agency) return null;
  const membership = agency.ownerId === userId ? { agencyId: agency.id, role: "OWNER" as const, status: "ACTIVE" as const, permissions: [] as string[] } : agency.members[0] ? { agencyId: agency.id, ...agency.members[0] } : null;
  return membership && agencyMemberCan(membership, agency.id, "agency.services.manage") ? agency : null;
}

async function uniqueSlug(title: string) {
  const base = slugifyOr(title, "agency-service").slice(0, 70);
  let slug = base, suffix = 1;
  while (await prisma.service.findUnique({ where: { slug }, select: { id: true } })) slug = `${base}-${++suffix}`;
  return slug;
}

export async function listAgencyServiceCatalog(userId: string) {
  const agency = await agencyFor(userId);
  if (!agency) return null;
  const [categories, services] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, group: true } }),
    prisma.service.findMany({
      where: { agencyId: agency.id }, orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, summary: true, description: true, status: true, rejectionReason: true, tags: true, startingPrice: true, category: { select: { name: true } }, packages: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, tier: true, name: true, price: true, isActive: true } } },
    }),
  ]);
  return { categories, services };
}

export async function createAgencyService(userId: string, input: z.infer<typeof providerServiceSchema>) {
  const agency = await agencyFor(userId);
  if (!agency) return { ok: false as const, error: "You do not have permission to manage agency services." };
  const category = await prisma.category.findFirst({ where: { id: input.categoryId, isActive: true }, select: { id: true } });
  if (!category) return { ok: false as const, error: "That category is unavailable." };
  await prisma.service.create({ data: { agencyId: agency.id, categoryId: category.id, title: input.title, slug: await uniqueSlug(input.title), summary: input.summary, description: input.description || null, tags: [...new Set(input.tags.split(",").map(x => x.trim()).filter(Boolean))].slice(0, 12), status: "DRAFT" } });
  return { ok: true as const };
}

export async function createAgencyPackage(userId: string, input: z.infer<typeof providerPackageSchema>) {
  const agency = await agencyFor(userId);
  if (!agency) return { ok: false as const, error: "You do not have permission to manage agency services." };
  const service = await prisma.service.findFirst({ where: { id: input.serviceId, agencyId: agency.id, status: { not: "ARCHIVED" } }, select: { id: true } });
  if (!service) return { ok: false as const, error: "Agency service not found." };
  const exists = await prisma.package.findFirst({ where: { serviceId: service.id, tier: input.tier, isActive: true }, select: { id: true } });
  if (exists) return { ok: false as const, error: "An active package with this tier already exists." };
  await prisma.package.create({ data: { serviceId: service.id, tier: input.tier, name: input.name, description: input.description || null, price: toDecimalString(parseRupees(input.price)), durationHours: input.durationHours ?? null, deliveryDays: input.deliveryDays ?? null, photographers: input.photographers, videographers: input.videographers, editedPhotos: input.editedPhotos ?? null, videosDelivered: input.videosDelivered ?? null, albums: input.albums, inclusions: [...new Set(input.inclusions.split("\n").map(x => x.trim()).filter(Boolean))].slice(0, 30) } });
  return { ok: true as const };
}

async function refreshAgencyPricing(agencyId: string, serviceId: string) {
  const cheapestPackage = await prisma.package.findFirst({ where: { serviceId, isActive: true }, orderBy: { price: "asc" }, select: { price: true } });
  await prisma.service.update({ where: { id: serviceId }, data: { startingPrice: cheapestPackage?.price ?? null } });
  const cheapestService = await prisma.service.findFirst({ where: { agencyId, status: "PUBLISHED", startingPrice: { not: null } }, orderBy: { startingPrice: "asc" }, select: { startingPrice: true } });
  await prisma.agency.update({ where: { id: agencyId }, data: { startingPrice: cheapestService?.startingPrice ?? null } });
}

export async function submitAgencyService(userId: string, serviceId: string, submit: boolean) {
  const agency = await agencyFor(userId);
  if (!agency) return { ok: false as const, error: "You do not have permission to manage agency services." };
  const service = await prisma.service.findFirst({ where: { id: serviceId, agencyId: agency.id, status: { not: "ARCHIVED" } }, select: { id: true, status: true } });
  if (!service) return { ok: false as const, error: "Agency service not found." };
  if (submit && await prisma.package.count({ where: { serviceId, isActive: true } }) === 0) return { ok: false as const, error: "Add at least one active package before submitting for review." };
  await prisma.service.update({ where: { id: service.id }, data: { status: submit ? "PENDING_REVIEW" : "DRAFT", publishedAt: null } });
  return { ok: true as const };
}

export async function archiveAgencyService(userId: string, rawId: string) {
  const parsed = providerServiceIdSchema.safeParse(rawId);
  const agency = await agencyFor(userId);
  if (!parsed.success || !agency) return { ok: false as const, error: "You do not have permission to archive this service." };
  const changed = await prisma.service.updateMany({ where: { id: parsed.data, agencyId: agency.id, status: { not: "ARCHIVED" } }, data: { status: "ARCHIVED", publishedAt: null } });
  return changed.count ? { ok: true as const } : { ok: false as const, error: "Agency service not found." };
}
