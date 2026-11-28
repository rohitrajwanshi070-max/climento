/**
 * Imports India's districts, PIN codes and post-office localities from the official India Post
 * "All India Pincode Directory" CSV published on data.gov.in (Open Government Data Platform India).
 *
 *   1. Download the CSV yourself from https://data.gov.in (search "All India Pincode Directory").
 *   2. npm run db:seed                                   (creates the 36 states/UTs first)
 *   3. npm run locations:import -- --file C:\path\to\pincode.csv [--dry-run]
 *
 * Nothing is invented: rows whose state cannot be matched are skipped and reported. The script is
 * re-runnable (createMany + skipDuplicates). The directory has no "city" level, so City rows are managed
 * separately by administrators; Locality.cityId stays empty until then.
 *
 * Accepted columns (case-insensitive): pincode, officename, district | districtname, statename | state.
 */
import { createReadStream } from "node:fs";
import { parse } from "csv-parse";
import { PrismaClient } from "@prisma/client";
import { normalizeName, STATE_NAME_ALIASES } from "../src/constants/locations";
import { slugify } from "../src/lib/slug";

const prisma = new PrismaClient();
const CHUNK = 5000;

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function titleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|[\s(\-/])([a-z])/g, (_m, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

/** "Boring Road S.O (Patna)" -> "Boring Road". Strips post-office type suffixes and bracketed notes. */
function cleanOfficeName(raw: string): string {
  return titleCase(
    raw
      .replace(/\(.*?\)/g, " ")
      .replace(/\b(h\.?o|s\.?o|b\.?o|g\.?p\.?o)\b\.?/gi, " ")
      .replace(/\s+/g, " "),
  );
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (value && value.trim()) return value.trim();
  }
  return "";
}

interface Row {
  pin: string;
  office: string;
  district: string;
  state: string;
}

async function readRows(file: string): Promise<Row[]> {
  const rows: Row[] = [];
  const parser = createReadStream(file).pipe(
    parse({
      columns: (header: string[]) => header.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, "")),
      skip_empty_lines: true,
      relax_column_count: true,
      bom: true,
    }),
  );
  for await (const record of parser as AsyncIterable<Record<string, string>>) {
    rows.push({
      pin: pick(record, ["pincode", "pin"]),
      office: pick(record, ["officename", "office"]),
      district: pick(record, ["district", "districtname"]),
      state: pick(record, ["statename", "state"]),
    });
  }
  return rows;
}

async function main(): Promise<void> {
  const file = arg("file");
  const dryRun = process.argv.includes("--dry-run");
  if (!file) throw new Error("Usage: npm run locations:import -- --file <pincode.csv> [--dry-run]");

  const states = await prisma.state.findMany({ select: { id: true, name: true } });
  if (states.length === 0) throw new Error("No states found. Run `npm run db:seed` first.");
  const stateByName = new Map(states.map((s) => [normalizeName(s.name), s.id]));

  const rows = await readRows(file);
  console.log(`Read ${rows.length} rows from ${file}`);

  const unknownStates = new Map<string, number>();
  let invalidPins = 0;

  // 1. Collect unique districts, PIN codes and localities in memory.
  const districts = new Map<string, { stateId: string; name: string; slug: string }>(); // key stateId|slug
  const pins = new Map<string, string>(); // pin -> districtKey (first one wins)
  const localities = new Map<string, { districtKey: string; pin: string; name: string }>();

  for (const row of rows) {
    if (!/^[1-9]\d{5}$/.test(row.pin) || !row.district) {
      invalidPins++;
      continue;
    }
    const normalizedState = normalizeName(row.state);
    const stateId = stateByName.get(STATE_NAME_ALIASES[normalizedState] ?? normalizedState);
    if (!stateId) {
      unknownStates.set(row.state, (unknownStates.get(row.state) ?? 0) + 1);
      continue;
    }
    const districtName = titleCase(row.district);
    const districtKey = `${stateId}|${slugify(districtName)}`;
    if (!districts.has(districtKey)) districts.set(districtKey, { stateId, name: districtName, slug: slugify(districtName) });
    if (!pins.has(row.pin)) pins.set(row.pin, districtKey);

    const name = cleanOfficeName(row.office);
    if (name) localities.set(`${districtKey}|${row.pin}|${name}`, { districtKey, pin: row.pin, name });
  }

  console.log(`Found ${districts.size} districts, ${pins.size} PIN codes, ${localities.size} localities.`);
  console.log(`Skipped ${invalidPins} rows with an invalid PIN or missing district.`);
  if (unknownStates.size > 0) {
    console.log("Skipped rows with unrecognised state names (add an alias in src/constants/locations.ts if valid):");
    for (const [name, count] of unknownStates) console.log(`  - "${name}": ${count} rows`);
  }
  if (dryRun) return console.log("Dry run: nothing written.");

  // 2. Write in dependency order, then resolve generated ids.
  await prisma.district.createMany({ data: [...districts.values()], skipDuplicates: true });
  const dbDistricts = await prisma.district.findMany({ select: { id: true, stateId: true, slug: true } });
  const districtId = new Map(dbDistricts.map((d) => [`${d.stateId}|${d.slug}`, d.id]));

  const pinData = [...pins].flatMap(([code, key]) => {
    const id = districtId.get(key);
    return id ? [{ code, districtId: id }] : [];
  });
  for (let i = 0; i < pinData.length; i += CHUNK) {
    await prisma.pinCode.createMany({ data: pinData.slice(i, i + CHUNK), skipDuplicates: true });
  }
  const dbPins = await prisma.pinCode.findMany({ select: { id: true, code: true } });
  const pinId = new Map(dbPins.map((p) => [p.code, p.id]));

  const localityData = [...localities.values()].flatMap((l) => {
    const dId = districtId.get(l.districtKey);
    const pId = pinId.get(l.pin);
    return dId && pId ? [{ districtId: dId, pinCodeId: pId, name: l.name, slug: slugify(l.name) || "locality" }] : [];
  });
  for (let i = 0; i < localityData.length; i += CHUNK) {
    await prisma.locality.createMany({ data: localityData.slice(i, i + CHUNK), skipDuplicates: true });
  }

  console.log(`Imported ${districts.size} districts, ${pinData.length} PIN codes, ${localityData.length} localities (existing rows were left untouched).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
