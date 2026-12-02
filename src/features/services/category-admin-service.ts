import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";
import type { z } from "zod";
import type { createCategorySchema, updateCategoryFlagsSchema } from "./category-admin-schemas";

type CreateInput = z.infer<typeof createCategorySchema>;
type FlagInput = z.infer<typeof updateCategoryFlagsSchema>;

export async function listAdminCategories() {
  return prisma.category.findMany({
    orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true, slug: true, name: true, group: true, description: true,
      isActive: true, isFeatured: true, sortOrder: true, createdAt: true,
      _count: { select: { services: true, children: true } },
    },
  });
}

export async function createAdminCategory(actorId: string, input: CreateInput) {
  const baseSlug = slugify(input.name);
  if (!baseSlug) return { ok: false as const, error: "Use a name containing English letters or numbers so the category URL is readable." };
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.category.findUnique({ where: { slug: baseSlug }, select: { id: true } });
      if (existing) return { ok: false as const, error: "A category with this name already exists. Choose a different name." };
      const last = await tx.category.findFirst({ where: { group: input.group }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
      const category = await tx.category.create({
        data: {
          name: input.name, slug: baseSlug, group: input.group,
          description: input.description || null, sortOrder: (last?.sortOrder ?? 0) + 10,
          isActive: false,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId, action: "catalogue.category.create", entityType: "Category", entityId: category.id,
          metadata: { name: category.name, slug: category.slug, group: category.group, initialStatus: "INACTIVE" },
        },
      });
      return { ok: true as const };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false as const, error: "A category with this URL already exists." };
    }
    console.error("[categories] create failed", error);
    return { ok: false as const, error: "We couldn't create this category. Please try again." };
  }
}

export async function updateAdminCategoryFlag(actorId: string, input: FlagInput) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Category" WHERE "id" = ${input.categoryId} FOR UPDATE`;
    const category = await tx.category.findUnique({ where: { id: input.categoryId }, select: { id: true, name: true, isActive: true, isFeatured: true } });
    if (!category) return { ok: false as const, error: "Category not found." };
    const previous = input.field === "isActive" ? category.isActive : category.isFeatured;
    const next = input.value === "true";
    if (input.field === "isFeatured" && next && !category.isActive) {
      return { ok: false as const, error: "Activate this category before featuring it." };
    }
    await tx.category.update({ where: { id: category.id }, data: input.field === "isActive" ? { isActive: next } : { isFeatured: next } });
    await tx.auditLog.create({
      data: {
        actorId, action: input.field === "isActive" ? "catalogue.category.visibility" : "catalogue.category.featured",
        entityType: "Category", entityId: category.id,
        metadata: { name: category.name, field: input.field, previous, next },
      },
    });
    return { ok: true as const };
  });
}
