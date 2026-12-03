import type { CategoryGroupKey } from "@/constants/categories";

export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  group: CategoryGroupKey;
}

export interface CategoryGroupDTO {
  group: CategoryGroupKey;
  label: string;
  categories: CategoryDTO[];
}
