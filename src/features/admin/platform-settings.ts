import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const DEFAULT_COMMISSION_BPS = 1000;
export const DEFAULT_DEPOSIT_BPS = 3000;

function readBasisPoints(value: Prisma.JsonValue | undefined, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 10_000
    ? value
    : fallback;
}

export function parsePercentInput(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const basisPoints = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(basisPoints) && basisPoints <= 10_000 ? basisPoints : null;
}

export function formatBasisPoints(value: number): string {
  return (value / 100).toFixed(2);
}

export async function getPlatformSettings() {
  const records = await prisma.platformSetting.findMany({
    where: { key: { in: ["commission.default_bps", "booking.default_deposit_bps"] } },
    select: { key: true, value: true, updatedAt: true },
  });
  const values = new Map(records.map((record) => [record.key, record] as const));
  const commission = values.get("commission.default_bps");
  const deposit = values.get("booking.default_deposit_bps");
  const commissionBps = readBasisPoints(commission?.value, DEFAULT_COMMISSION_BPS);
  const depositBps = readBasisPoints(deposit?.value, DEFAULT_DEPOSIT_BPS);
  return {
    commissionPercent: formatBasisPoints(commissionBps),
    depositPercent: formatBasisPoints(depositBps),
    updatedAt: [commission?.updatedAt, deposit?.updatedAt].filter(Boolean).sort((a, b) => b!.getTime() - a!.getTime())[0] ?? null,
  };
}

/**
 * These defaults are snapshotted into each new booking. Updating them never
 * changes the financial terms of an existing booking.
 */
export async function updatePlatformSettings(input: {
  actorId: string;
  commissionBps: number;
  depositBps: number;
}) {
  return prisma.$transaction(async (tx) => {
    const keys = ["commission.default_bps", "booking.default_deposit_bps"] as const;
    const current = await tx.platformSetting.findMany({
      where: { key: { in: [...keys] } },
      select: { key: true, value: true },
    });
    const previous = Object.fromEntries(current.map((item) => [item.key, item.value]));
    const next = {
      "commission.default_bps": input.commissionBps,
      "booking.default_deposit_bps": input.depositBps,
    };

    for (const key of keys) {
      const description = key === "commission.default_bps"
        ? "Default platform commission in basis points for new bookings."
        : "Default customer deposit in basis points for new bookings.";
      await tx.platformSetting.upsert({
        where: { key },
        update: { value: next[key], description, updatedById: input.actorId },
        create: { key, value: next[key], description, updatedById: input.actorId },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "platform.settings.update",
        entityType: "PlatformSetting",
        entityId: "commission.default_bps,booking.default_deposit_bps",
        metadata: {
          previous,
          next,
          note: "Changes apply only to booking requests created after this update.",
        },
      },
    });
  });
}
