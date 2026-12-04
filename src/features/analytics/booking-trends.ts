import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type BookingTrendPoint = {
  month: string;
  bookings: number;
  completed: number;
};

export async function getBookingTrend(scope: { providerId: string } | { agencyId: string }): Promise<BookingTrendPoint[]> {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const rows = await prisma.$queryRaw<Array<{ month: Date; bookings: bigint; completed: bigint }>>(
    "providerId" in scope
      ? Prisma.sql`SELECT date_trunc('month', "createdAt") AS month, COUNT(*)::bigint AS bookings, COUNT(*) FILTER (WHERE status = 'COMPLETED')::bigint AS completed FROM "Booking" WHERE "providerId" = ${scope.providerId} AND "createdAt" >= ${start} GROUP BY date_trunc('month', "createdAt") ORDER BY month ASC`
      : Prisma.sql`SELECT date_trunc('month', "createdAt") AS month, COUNT(*)::bigint AS bookings, COUNT(*) FILTER (WHERE status = 'COMPLETED')::bigint AS completed FROM "Booking" WHERE "agencyId" = ${scope.agencyId} AND "createdAt" >= ${start} GROUP BY date_trunc('month', "createdAt") ORDER BY month ASC`,
  );
  const byMonth = new Map(rows.map((row) => [
    `${row.month.getUTCFullYear()}-${String(row.month.getUTCMonth() + 1).padStart(2, "0")}`,
    { bookings: Number(row.bookings), completed: Number(row.completed) },
  ]));
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    return {
      month: new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(date),
      bookings: byMonth.get(key)?.bookings ?? 0,
      completed: byMonth.get(key)?.completed ?? 0,
    };
  });
}
