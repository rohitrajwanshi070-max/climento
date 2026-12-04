import "server-only";
import { CATEGORY_GROUP_LABELS, CATEGORY_GROUP_ORDER, SEED_CATEGORIES } from "@/constants/categories";
import { prisma } from "@/lib/prisma";
import type { CategoryGroupDTO } from "./types";

/**
 * Active categories grouped for navigation. If the database is not configured yet,
 * use the built-in launch catalogue so the public homepage can still be previewed locally.
 */
export async function getCategoryGroups(): Promise<CategoryGroupDTO[]> {
  try {
    const rows = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true, group: true },
    });

    if (rows.length > 0) {
      return CATEGORY_GROUP_ORDER.map((group) => ({
        group,
        label: CATEGORY_GROUP_LABELS[group],
        categories: rows.filter((row) => row.group === group),
      })).filter((entry) => entry.categories.length > 0);
    }
  } catch (error) {
    console.warn("[categories] database unavailable; using built-in catalogue for preview", error);
  }

  return CATEGORY_GROUP_ORDER.map((group) => ({
    group,
    label: CATEGORY_GROUP_LABELS[group],
    categories: SEED_CATEGORIES.filter((category) => category.group === group).map((category) => ({
      id: category.slug,
      slug: category.slug,
      name: category.name,
      group: category.group,
    })),
  }));
}
