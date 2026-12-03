import type { DisputeAttention } from "@/lib/dispute-attention";

const PRIORITY: Record<DisputeAttention, number> = {
  URGENT: 0,
  OVERDUE: 1,
  ON_TRACK: 2,
  RESOLVED: 3,
};

export function sortDisputesForAdmin<T extends {
  attention: DisputeAttention;
  createdAt: Date;
}>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const priorityDifference = PRIORITY[a.attention] - PRIORITY[b.attention];
    if (priorityDifference !== 0) return priorityDifference;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}
