/**
 * Idempotent, non-destructive seed: it only CREATES rows that are missing and never overwrites values an
 * administrator has since edited. Run with: npm run db:seed
 *
 * Seeds: country, the 28 states and 8 union territories, service categories, and default platform settings.
 * Not seeded here: districts, cities, localities and PIN codes (import them: see scripts/import-locations.ts),
 * and the first administrator account (arrives with authentication in Phase 2).
 */
import { PrismaClient } from "@prisma/client";
import { SEED_CATEGORIES } from "../src/constants/categories";
import { INDIAN_STATES_AND_UTS } from "../src/constants/locations";
import { slugify } from "../src/lib/slug";

const prisma = new PrismaClient();

/** Starting values only. Business owners must review these before launch; admins can change them later. */
const DEFAULT_SETTINGS: ReadonlyArray<{ key: string; value: number; description: string }> = [
  { key: "commission.default_bps", value: 1000, description: "Default platform commission in basis points (1000 = 10%). PLACEHOLDER: confirm before launch." },
  { key: "booking.default_deposit_bps", value: 3000, description: "Default booking deposit in basis points (3000 = 30%). PLACEHOLDER: confirm before launch." },
  { key: "booking.provider_response_hours", value: 48, description: "Hours a professional has to accept or reject a request. PLACEHOLDER." },
  { key: "booking.deposit_window_hours", value: 24, description: "Hours a customer has to pay the deposit after acceptance before the slot is released. PLACEHOLDER." },
];

async function main(): Promise<void> {
  const country = await prisma.country.upsert({
    where: { code: "IN" },
    update: {},
    create: { code: "IN", name: "India" },
  });

  for (const state of INDIAN_STATES_AND_UTS) {
    await prisma.state.upsert({
      where: { code: state.code },
      update: {},
      create: { countryId: country.id, code: state.code, name: state.name, slug: slugify(state.name), type: state.type },
    });
  }

  for (const category of SEED_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { slug: category.slug, name: category.name, group: category.group, sortOrder: category.sortOrder },
    });
  }

  for (const setting of DEFAULT_SETTINGS) {
    await prisma.platformSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: { key: setting.key, value: setting.value, description: setting.description },
    });
  }

  const [states, categories, settings] = await Promise.all([
    prisma.state.count(),
    prisma.category.count(),
    prisma.platformSetting.count(),
  ]);
  console.log(`Seed complete: ${states} states/UTs, ${categories} categories, ${settings} platform settings.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
