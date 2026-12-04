/**
 * Liveness probe: confirms that the Next.js process can serve requests.
 * Intentionally does not depend on PostgreSQL or expose runtime diagnostics.
 */
export function GET(): Response {
  return Response.json(
    { status: "ok" },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
