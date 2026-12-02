import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Liveness plus database reachability. Exposes no configuration or error detail. */
export async function GET(): Promise<Response> {
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "up" }, { headers });
  } catch (error) {
    // Do not log raw driver errors here: they may contain internal host or
    // connection details. Detailed diagnostics belong in a redacted logger.
    console.error("[health] database readiness check failed");
    return Response.json({ status: "degraded", database: "down" }, { status: 503, headers });
  }
}
