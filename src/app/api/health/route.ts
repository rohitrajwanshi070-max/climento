import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Liveness plus database reachability. Exposes no configuration or error detail. */
export async function GET(): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "up" }, { headers });
  } catch (error) {
    console.error("[health] database check failed", error);
    return Response.json({ status: "degraded", database: "down" }, { status: 503, headers });
  }
}
