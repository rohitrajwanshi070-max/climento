import { slugify } from "../lib/slug";

export type CategoryGroupKey = "PHOTOGRAPHY" | "VIDEOGRAPHY" | "ADDITIONAL";

export const CATEGORY_GROUP_ORDER: readonly CategoryGroupKey[] = ["PHOTOGRAPHY", "VIDEOGRAPHY", "ADDITIONAL"];

export const CATEGORY_GROUP_LABELS: Readonly<Record<CategoryGroupKey, string>> = {
  PHOTOGRAPHY: "Photography",
  VIDEOGRAPHY: "Videography",
  ADDITIONAL: "Additional services",
};

/** Initial category set. After seeding, categories are managed by administrators in the database. */
const NAMES: Readonly<Record<CategoryGroupKey, readonly string[]>> = {
  PHOTOGRAPHY: [
    "Wedding", "Pre-Wedding", "Engagement", "Portrait", "Fashion", "Product", "Food", "Commercial",
    "Maternity", "Newborn", "Birthday", "Event", "Travel", "Real Estate", "Corporate",
  ],
  VIDEOGRAPHY: [
    "Wedding Films", "Cinematic Films", "Event Videography", "Corporate Videos", "Music Videos",
    "Documentary", "Promotional Videos", "Social Media Videos", "Live Streaming",
  ],
  ADDITIONAL: [
    "Drone Photography", "Drone Videography", "Cinematography", "Video Editing", "Photo Editing",
    "Color Grading", "Album Design", "Printing", "Studio Rental", "Camera Rental", "Lens Rental",
    "Lighting Equipment Rental", "Gimbal Rental", "Production Crew", "Sound Technicians",
    "Lighting Technicians",
  ],
};

export interface SeedCategory {
  slug: string;
  name: string;
  group: CategoryGroupKey;
  sortOrder: number;
}

export const SEED_CATEGORIES: readonly SeedCategory[] = CATEGORY_GROUP_ORDER.flatMap((group) =>
  NAMES[group].map((name, index) => ({ slug: slugify(name), name, group, sortOrder: (index + 1) * 10 })),
);
