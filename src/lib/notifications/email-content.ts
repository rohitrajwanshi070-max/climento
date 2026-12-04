/** Returns only same-origin notification links; external destinations are discarded. */
export function resolveNotificationDestination(
  link: string | null | undefined,
  baseUrl: string | null | undefined,
): string | null {
  if (!link || !baseUrl) return null;
  try {
    const appOrigin = new URL(baseUrl).origin;
    if (!appOrigin || appOrigin === "null") return null;
    const candidate = new URL(link, appOrigin);
    return candidate.origin === appOrigin ? candidate.toString() : null;
  } catch {
    return null;
  }
}

/** Escapes all HTML metacharacters before untrusted notification text is interpolated. */
export function escapeNotificationHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
