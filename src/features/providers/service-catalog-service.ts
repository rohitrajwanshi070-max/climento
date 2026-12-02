import "server-only";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { slugifyOr } from "@/lib/slug";
import { parseRupees, toDecimalString } from "@/lib/money";
import type { z } from "zod";
import { providerPackageSchema, providerServiceSchema, packageAddOnSchema } from "./service-catalog-schemas";

type ServiceInput = z.infer<typeof providerServiceSchema>;
type PackageInput = z.infer<typeof providerPackageSchema>;
type AddOnInput = z.infer<typeof packageAddOnSchema>;

function tagsFromInput(value: string): string[] {
  return [...new Set(value.split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 12);
}

async function uniqueServiceSlug(title: string) {
  const base = slugifyOr(title, "creative-service").slice(0, 70);
  let candidate = base;
  let suffix = 1;
  while (await prisma.service.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
  return candidate;
}

export async function listProviderServiceCatalog(userId: string) {
  const provider = await prisma.provider.findUnique({ where: { userId }, select: { id: true } });
  if (!provider) return { categories: [], services: [] };

  const [categories, services] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, group: true },
    }),
    prisma.service.findMany({
      where: { providerId: provider.id },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true, title: true, slug: true, summary: true, description: true, status: true, rejectionReason: true, tags: true, startingPrice: true, createdAt: true,
        category: { select: { name: true } },
        packages: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            id: true, tier: true, name: true, description: true, price: true, durationHours: true, deliveryDays: true,
            photographers: true, videographers: true, editedPhotos: true, videosDelivered: true, albums: true, inclusions: true, isActive: true,
            addOns: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, description: true, price: true } },
          },
        },
      },
    }),
  ]);
  return { categories, services };
}

export async function createProviderService(userId: string, input: ServiceInput) {
  const provider = await prisma.provider.findUnique({ where: { userId }, select: { id: true } });
  if (!provider) return { ok: false as const, error: "Professional profile not found." };
  const category = await prisma.category.findFirst({ where: { id: input.categoryId, isActive: true }, select: { id: true } });
  if (!category) return { ok: false as const, error: "That category is unavailable. Please choose another." };
  const slug = await uniqueServiceSlug(input.title);
  await prisma.service.create({
    data: {
      providerId: provider.id, categoryId: category.id, title: input.title, slug,
      summary: input.summary, description: input.description || null, tags: tagsFromInput(input.tags),
      status: "DRAFT",
    },
  });
  return { ok: true as const };
}

export async function createProviderPackage(userId: string, input: PackageInput) {
  const service = await prisma.service.findFirst({ where: { id: input.serviceId, provider: { userId }, status: { not: "ARCHIVED" } }, select: { id: true } });
  if (!service) return { ok: false as const, error: "Service not found." };
  const price = toDecimalString(parseRupees(input.price));
  const existingTier = await prisma.package.findFirst({ where: { serviceId: service.id, tier: input.tier, isActive: true }, select: { id: true } });
  if (existingTier) return { ok: false as const, error: `An active ${input.tier.toLowerCase()} package already exists for this service. Archive it before adding another.` };

  await prisma.package.create({
    data: {
      serviceId: service.id, tier: input.tier, name: input.name, description: input.description || null,
      price, durationHours: input.durationHours ?? null, deliveryDays: input.deliveryDays ?? null,
      photographers: input.photographers, videographers: input.videographers, editedPhotos: input.editedPhotos ?? null,
      videosDelivered: input.videosDelivered ?? null, albums: input.albums,
      inclusions: [...new Set(input.inclusions.split("\n").map((item) => item.trim()).filter(Boolean))].slice(0, 30),
    },
  });
  await refreshProviderStartingPrice(service.id);
  return { ok: true as const };
}

async function refreshProviderStartingPrice(serviceId: string) {
  const service = await prisma.service.findUnique({ where: { id: serviceId }, select: { providerId: true } });
  if (!service?.providerId) return;
  const cheapest = await prisma.package.findFirst({
    where: { serviceId, isActive: true },
    orderBy: { price: "asc" },
    select: { price: true },
  });
  await prisma.service.update({ where: { id: serviceId }, data: { startingPrice: cheapest?.price ?? null } });
  const providerServices = await prisma.service.findMany({
    where: { providerId: service.providerId, status: "PUBLISHED", startingPrice: { not: null } },
    orderBy: { startingPrice: "asc" },
    select: { startingPrice: true },
    take: 1,
  });
  await prisma.provider.update({
    where: { id: service.providerId },
    data: { startingPrice: providerServices[0]?.startingPrice ?? null },
  });
}

export async function createProviderPackageAddOn(userId: string, input: AddOnInput) {
  const packageRecord = await prisma.package.findFirst({
    where: { id: input.packageId, service: { provider: { userId }, status: { not: "ARCHIVED" } }, isActive: true },
    select: { id: true },
  });
  if (!packageRecord) return { ok: false as const, error: "Active package not found." };
  await prisma.packageAddOn.create({
    data: { packageId: packageRecord.id, name: input.name, description: input.description || null, price: toDecimalString(parseRupees(input.price)) },
  });
  return { ok: true as const };
}

export async function setProviderServicePublished(userId: string, serviceId: string, publish: boolean) {
  const service = await prisma.service.findFirst({
    where: { id: serviceId, provider: { userId } },
    select: { id: true, providerId: true },
  });
  if (!service || !service.providerId) return { ok: false as const, error: "Service not found." };
  if (publish) {
    const count = await prisma.package.count({ where: { serviceId, isActive: true } });
    if (count === 0) return { ok: false as const, error: "Add at least one active package before publishing this service." };
  }
  await prisma.service.update({
    where: { id: service.id },
    data: { status: publish ? "PENDING_REVIEW" : "DRAFT", publishedAt: null },
  });
  await refreshProviderStartingPrice(service.id);
  return { ok: true as const, submittedForReview: publish };
}

export async function archiveProviderService(userId: string, serviceId: string) {
  const service = await prisma.service.findFirst({ where: { id: serviceId, provider: { userId } }, select: { id: true } });
  if (!service) return { ok: false as const, error: "Service not found." };
  await prisma.service.update({ where: { id: service.id }, data: { status: "ARCHIVED", publishedAt: null } });
  await refreshProviderStartingPrice(service.id);
  return { ok: true as const };
}

export async function deactivateProviderPackage(userId: string, packageId: string) {
  const packageRecord = await prisma.package.findFirst({
    where: { id: packageId, service: { provider: { userId } } },
    select: { id: true, serviceId: true },
  });
  if (!packageRecord) return { ok: false as const, error: "Package not found." };
  await prisma.package.update({ where: { id: packageRecord.id }, data: { isActive: false } });
  const remainingPackages = await prisma.package.count({ where: { serviceId: packageRecord.serviceId, isActive: true } });
  if (remainingPackages === 0) {
    await prisma.service.update({ where: { id: packageRecord.serviceId }, data: { status: "DRAFT", publishedAt: null } });
  }
  await refreshProviderStartingPrice(packageRecord.serviceId);
  return { ok: true as const };
}

export async function deactivateProviderAddOn(userId: string, addOnId: string) {
  const addOn = await prisma.packageAddOn.findFirst({
    where: { id: addOnId, servicePackage: { service: { provider: { userId } } } },
    select: { id: true },
  });
  if (!addOn) return { ok: false as const, error: "Add-on not found." };
  await prisma.packageAddOn.update({ where: { id: addOn.id }, data: { isActive: false } });
  return { ok: true as const };
}


export async function getPendingCatalogueServices() {
  return prisma.service.findMany({
    where: { status: "PENDING_REVIEW" },
    orderBy: { updatedAt: "asc" },
    take: 100,
    select: {
      id: true, title: true, slug: true, summary: true, description: true, tags: true, createdAt: true, updatedAt: true,
      category: { select: { name: true, group: true } },
      provider: { select: { id: true, displayName: true, slug: true, userId: true, verificationStatus: true } },
      agency: { select: { id: true, name: true, slug: true, ownerId: true, verificationStatus: true } },
      packages: {
        where: { isActive: true },
        orderBy: { price: "asc" },
        take: 10,
        select: { id: true, name: true, tier: true, price: true, durationHours: true, deliveryDays: true, inclusions: true },
      },
    },
  });
}

export async function moderateCatalogueService(
  adminId: string,
  serviceId: string,
  decision: "APPROVE" | "REJECT",
  note: string,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Service" WHERE "id" = ${serviceId} FOR UPDATE`;
      const service = await tx.service.findUnique({
        where: { id: serviceId },
        select: {
          id: true, title: true, status: true, providerId: true, agencyId: true,
          provider: { select: { userId: true } },
          agency: { select: { ownerId: true } },
        },
      });
      if (!service || service.status !== "PENDING_REVIEW") {
        return { ok: false as const, error: "This listing is no longer waiting for moderation." };
      }
      const packageCount = await tx.package.count({ where: { serviceId, isActive: true } });
      if (decision === "APPROVE" && packageCount === 0) {
        return { ok: false as const, error: "This listing has no active package. Ask the professional to add pricing before approval." };
      }
      const approved = decision === "APPROVE";
      await tx.service.update({
        where: { id: service.id },
        data: {
          status: approved ? "PUBLISHED" : "REJECTED",
          publishedAt: approved ? new Date() : null,
          rejectionReason: approved ? null : note,
        },
      });
      const ownerId = service.provider?.userId ?? service.agency?.ownerId;
      if (ownerId) {
        await createInAppNotification(tx, {
          userId: ownerId,
          type: "SYSTEM",
          title: approved ? "Your service listing is live" : "Your service listing needs changes",
          body: approved
            ? `“${service.title}” has passed Climento catalogue moderation and is now public.`
            : `“${service.title}” was not approved. Reviewer note: ${note}`,
          link: service.providerId ? "/provider/services" : "/agency",
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: approved ? "catalogue.service.approve" : "catalogue.service.reject",
          entityType: "Service",
          entityId: service.id,
          metadata: { title: service.title, providerId: service.providerId, agencyId: service.agencyId, note: note || null },
        },
      });
      if (service.providerId) {
        const cheapest = await tx.service.findMany({
          where: { providerId: service.providerId, status: "PUBLISHED", startingPrice: { not: null } },
          orderBy: { startingPrice: "asc" }, take: 1, select: { startingPrice: true },
        });
        await tx.provider.update({ where: { id: service.providerId }, data: { startingPrice: cheapest[0]?.startingPrice ?? null } });
      }
      if (service.agencyId) {
        const cheapest = await tx.service.findMany({
          where: { agencyId: service.agencyId, status: "PUBLISHED", startingPrice: { not: null } },
          orderBy: { startingPrice: "asc" }, take: 1, select: { startingPrice: true },
        });
        await tx.agency.update({ where: { id: service.agencyId }, data: { startingPrice: cheapest[0]?.startingPrice ?? null } });
      }
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[catalogue] moderation failed", error);
    return { ok: false as const, error: "We couldn't update this listing. Please refresh and try again." };
  }
}
