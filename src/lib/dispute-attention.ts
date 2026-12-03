export type DisputeAttention = "ON_TRACK" | "OVERDUE" | "URGENT" | "RESOLVED";

const ACTIVE_STATUSES = new Set(["OPEN", "UNDER_REVIEW"]);
const HOUR_MS = 60 * 60 * 1000;

export function getDisputeAttention(input: {
  status: string;
  createdAt: Date;
  now?: Date;
}): { attention: DisputeAttention; ageHours: number } {
  const ageHours = Math.max(0, Math.floor(((input.now ?? new Date()).getTime() - input.createdAt.getTime()) / HOUR_MS));
  if (!ACTIVE_STATUSES.has(input.status)) return { attention: "RESOLVED", ageHours };
  if (ageHours >= 72) return { attention: "URGENT", ageHours };
  if (ageHours >= 24) return { attention: "OVERDUE", ageHours };
  return { attention: "ON_TRACK", ageHours };
}
