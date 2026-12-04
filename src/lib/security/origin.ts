/**
 * Rejects cross-origin browser requests to cookie-authenticated API endpoints.
 * Server actions have their own Next.js origin checks; this helper protects
 * the JSON routes that use the application's HTTP-only session cookie.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).origin === new URL(request.url).origin;
    } catch {
      return false;
    }
  }

  // Modern browsers send Sec-Fetch-Site even when Origin is omitted.
  return request.headers.get("sec-fetch-site") === "same-origin";
}
