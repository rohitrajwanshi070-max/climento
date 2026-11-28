import "server-only";
import { CATEGORY_GROUP_LABELS, CATEGORY_GROUP_ORDER } from "@/constants/categories";
import { prisma } from "@/lib/prisma";
import type { CategoryGroupDTO } from "./types";

/**
 * Active categories grouped for navigation. Categories are database-driven (administrators manage them).
 * A database failure is logged and returns an empty list so marketing pages degrade instead of crashing.
 */
export async function getCategoryGroups(): Promise<CategoryGroupDTO[]> {
  try {
    const rows = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true, group: true },
    });

    return CATEGORY_GROUP_ORDER.map((group) => ({
      group,
      label: CATEGORY_GROUP_LABELS[group],
      categories: rows.filter((row) => row.group === group),
    })).filter((entry) => entry.categories.length > 0);
  } catch (error) {
    console.error("[categories] failed to load categories", error);
    return [];
  }
}
