/** URL-safe ASCII slug. Returns an empty string when the input has no Latin letters or digits. */
export function slugify(input: string, maxLength = 80): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
  return slug;
}

/** Like slugify, but never returns an empty string (e.g. for names written only in Devanagari). */
export function slugifyOr(input: string, fallback: string): string {
  return slugify(input) || fallback;
}
