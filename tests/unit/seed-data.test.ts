import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BOOKING_STATUSES } from "@/constants/booking";
import { SEED_CATEGORIES } from "@/constants/categories";
import { INDIAN_STATES_AND_UTS, normalizeName, STATE_NAME_ALIASES } from "@/constants/locations";
import { AGENCY_MEMBER_ROLES, ROLES } from "@/constants/roles";

function enumValues(schema: string, name: string): string[] {
  const match = new RegExp(`enum ${name} \\{([^}]*)\\}`).exec(schema);
  if (!match?.[1]) throw new Error(`enum ${name} not found in schema.prisma`);
  return match[1].split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("//"));
}

describe("seed data", () => {
  it("has unique category slugs and covers all three groups", () => {
    const slugs = SEED_CATEGORIES.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(SEED_CATEGORIES.filter((c) => c.group === "PHOTOGRAPHY")).toHaveLength(15);
    expect(SEED_CATEGORIES.filter((c) => c.group === "VIDEOGRAPHY")).toHaveLength(9);
    expect(SEED_CATEGORIES.filter((c) => c.group === "ADDITIONAL")).toHaveLength(16);
  });

  it("lists 28 states and 8 union territories with unique codes", () => {
    expect(INDIAN_STATES_AND_UTS.filter((s) => s.type === "STATE")).toHaveLength(28);
    expect(INDIAN_STATES_AND_UTS.filter((s) => s.type === "UNION_TERRITORY")).toHaveLength(8);
    expect(new Set(INDIAN_STATES_AND_UTS.map((s) => s.code)).size).toBe(36);
  });

  it("points every state alias at a real state", () => {
    const known = new Set(INDIAN_STATES_AND_UTS.map((s) => normalizeName(s.name)));
    for (const target of Object.values(STATE_NAME_ALIASES)) expect(known.has(target)).toBe(true);
  });
});

describe("constants stay in sync with prisma/schema.prisma", () => {
  const schema = readFileSync(join(process.cwd(), "prisma", "schema.prisma"), "utf8");

  it("Role", () => expect(enumValues(schema, "Role")).toEqual([...ROLES]));
  it("BookingStatus", () => expect(enumValues(schema, "BookingStatus")).toEqual([...BOOKING_STATUSES]));
  it("AgencyMemberRole", () => expect(enumValues(schema, "AgencyMemberRole")).toEqual([...AGENCY_MEMBER_ROLES]));
});
