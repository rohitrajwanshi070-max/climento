import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type RevenueTrendPoint = { month: string; gross: number; commission: number; completed: number };

/** Completed booking value and platform commission, scoped to one listing tenant. */
export async function getRevenueTrend(scope: { providerId: string } | { agencyId: string }): Promise<RevenueTrendPoint[]> {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const rows = await prisma.$queryRaw<Array<{ month: Date; gross: Prisma.Decimal; commission: Prisma.Decimal; completed: bigint }>>(
    "providerId" in scope
      ? Prisma.sql`SELECT date_trunc('month', "completedAt") AS month, COALESCE(SUM("totalAmount"), 0)::numeric AS gross, COALESCE(SUM("commissionAmount"), 0)::numeric AS commission, COUNT(*)::bigint AS completed FROM "Booking" WHERE "providerId" = ${scope.providerId} AND status = 'COMPLETED' AND "completedAt" >= ${start} GROUP BY date_trunc('month', "completedAt") ORDER BY month ASC`
      : Prisma.sql`SELECT date_trunc('month', "completedAt") AS month, COALESCE(SUM("totalAmount"), 0)::numeric AS gross, COALESCE(SUM("commissionAmount"), 0)::numeric AS commission, COUNT(*)::bigint AS completed FROM "Booking" WHERE "agencyId" = ${scope.agencyId} AND status = 'COMPLETED' AND "completedAt" >= ${start} GROUP BY date_trunc('month', "completedAt") ORDER BY month ASC`,
  );
  const byMonth = new Map(rows.map((row) => [
    `${row.month.getUTCFullYear()}-${String(row.month.getUTCMonth() + 1).padStart(2, "0")}`,
    { gross: Number(row.gross), commission: Number(row.commission), completed: Number(row.completed) },
  ]));
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    return {
      month: new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(date),
      gross: byMonth.get(key)?.gross ?? 0,
      commission: byMonth.get(key)?.commission ?? 0,
      completed: byMonth.get(key)?.completed ?? 0,
    };
  });
}
