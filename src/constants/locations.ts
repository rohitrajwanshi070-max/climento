export interface SeedState {
  /** ISO 3166-2 code */
  code: string;
  name: string;
  type: "STATE" | "UNION_TERRITORY";
}

/** All 28 states and 8 union territories of India (ISO 3166-2:IN). Districts and PIN codes are imported, not hard-coded. */
export const INDIAN_STATES_AND_UTS: readonly SeedState[] = [
  { code: "IN-AP", name: "Andhra Pradesh", type: "STATE" },
  { code: "IN-AR", name: "Arunachal Pradesh", type: "STATE" },
  { code: "IN-AS", name: "Assam", type: "STATE" },
  { code: "IN-BR", name: "Bihar", type: "STATE" },
  { code: "IN-CG", name: "Chhattisgarh", type: "STATE" },
  { code: "IN-GA", name: "Goa", type: "STATE" },
  { code: "IN-GJ", name: "Gujarat", type: "STATE" },
  { code: "IN-HR", name: "Haryana", type: "STATE" },
  { code: "IN-HP", name: "Himachal Pradesh", type: "STATE" },
  { code: "IN-JH", name: "Jharkhand", type: "STATE" },
  { code: "IN-KA", name: "Karnataka", type: "STATE" },
  { code: "IN-KL", name: "Kerala", type: "STATE" },
  { code: "IN-MP", name: "Madhya Pradesh", type: "STATE" },
  { code: "IN-MH", name: "Maharashtra", type: "STATE" },
  { code: "IN-MN", name: "Manipur", type: "STATE" },
  { code: "IN-ML", name: "Meghalaya", type: "STATE" },
  { code: "IN-MZ", name: "Mizoram", type: "STATE" },
  { code: "IN-NL", name: "Nagaland", type: "STATE" },
  { code: "IN-OD", name: "Odisha", type: "STATE" },
  { code: "IN-PB", name: "Punjab", type: "STATE" },
  { code: "IN-RJ", name: "Rajasthan", type: "STATE" },
  { code: "IN-SK", name: "Sikkim", type: "STATE" },
  { code: "IN-TN", name: "Tamil Nadu", type: "STATE" },
  { code: "IN-TS", name: "Telangana", type: "STATE" },
  { code: "IN-TR", name: "Tripura", type: "STATE" },
  { code: "IN-UP", name: "Uttar Pradesh", type: "STATE" },
  { code: "IN-UK", name: "Uttarakhand", type: "STATE" },
  { code: "IN-WB", name: "West Bengal", type: "STATE" },
  { code: "IN-AN", name: "Andaman and Nicobar Islands", type: "UNION_TERRITORY" },
  { code: "IN-CH", name: "Chandigarh", type: "UNION_TERRITORY" },
  { code: "IN-DH", name: "Dadra and Nagar Haveli and Daman and Diu", type: "UNION_TERRITORY" },
  { code: "IN-DL", name: "Delhi", type: "UNION_TERRITORY" },
  { code: "IN-JK", name: "Jammu and Kashmir", type: "UNION_TERRITORY" },
  { code: "IN-LA", name: "Ladakh", type: "UNION_TERRITORY" },
  { code: "IN-LD", name: "Lakshadweep", type: "UNION_TERRITORY" },
  { code: "IN-PY", name: "Puducherry", type: "UNION_TERRITORY" },
];

/**
 * Spellings found in public PIN directories that differ from the current official names.
 * Keys and values are compared after normalizeName().
 */
export const STATE_NAME_ALIASES: Readonly<Record<string, string>> = {
  orissa: "odisha",
  uttaranchal: "uttarakhand",
  pondicherry: "puducherry",
  "nct of delhi": "delhi",
  "andaman and nicobar": "andaman and nicobar islands",
  "dadra and nagar haveli": "dadra and nagar haveli and daman and diu",
  "daman and diu": "dadra and nagar haveli and daman and diu",
  "jammu and kashmir ut": "jammu and kashmir",
};

export function normalizeName(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
