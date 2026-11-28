/**
 * Money handling. Amounts are INTEGER PAISE (1 INR = 100 paise) held as bigint in memory and stored as
 * Decimal(12,2) in PostgreSQL. Floating-point numbers are never used for money.
 * Rates are integer basis points (1 bp = 0.01%), e.g. 12.5% = 1250 bps.
 */

export type Paise = bigint;

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyError";
  }
}

const RUPEES_RE = /^(\d{1,10})(?:\.(\d{1,2}))?$/; // Decimal(12,2) = 10 integer digits + 2 decimals
const PERCENT_RE = /^(\d{1,3})(?:\.(\d{1,2}))?$/; // Decimal(5,2)
const MAX_BPS = 10_000n;

export type Rounding = "half-up" | "down" | "up";

/** "1234.5" -> 123450n. Accepts at most two decimals; rejects signs, exponents and separators. */
export function parseRupees(input: string): Paise {
  const match = RUPEES_RE.exec(input.trim());
  if (!match) throw new MoneyError(`Invalid amount: "${input}"`);
  const [, rupees = "0", fraction = ""] = match;
  return BigInt(rupees) * 100n + BigInt(fraction.padEnd(2, "0"));
}

/** 123450n -> "1234.50" (the exact string Prisma accepts for a Decimal column). */
export function toDecimalString(amount: Paise): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const rupees = abs / 100n;
  const paise = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${rupees}.${paise}`;
}

/** "12.5" -> 1250 basis points. Valid range 0 to 100 percent. */
export function parsePercentToBps(input: string): number {
  const match = PERCENT_RE.exec(input.trim());
  if (!match) throw new MoneyError(`Invalid percentage: "${input}"`);
  const [, whole = "0", fraction = ""] = match;
  const bps = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (bps > MAX_BPS) throw new MoneyError(`Percentage out of range: "${input}"`);
  return Number(bps);
}

export function bpsToPercentString(bps: number): string {
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) throw new MoneyError(`Invalid basis points: ${bps}`);
  return toDecimalString(BigInt(bps));
}

/** amount x bps / 10_000 with explicit rounding. Only non-negative amounts are supported. */
export function percentOf(amount: Paise, bps: number | bigint, rounding: Rounding = "half-up"): Paise {
  const rate = BigInt(bps);
  if (amount < 0n) throw new MoneyError("percentOf does not accept negative amounts");
  if (rate < 0n || rate > MAX_BPS) throw new MoneyError(`Basis points out of range: ${bps}`);
  const product = amount * rate;
  switch (rounding) {
    case "down":
      return product / MAX_BPS;
    case "up":
      return (product + MAX_BPS - 1n) / MAX_BPS;
    case "half-up":
      return (product + MAX_BPS / 2n) / MAX_BPS;
  }
}

export function sum(amounts: readonly Paise[]): Paise {
  return amounts.reduce((total, value) => total + value, 0n);
}

/** Commission is rounded half-up; the professional's share is the remainder, so the two always add up exactly. */
export function splitCommission(total: Paise, rateBps: number): { commission: Paise; net: Paise } {
  const commission = percentOf(total, rateBps, "half-up");
  return { commission, net: total - commission };
}

/** Deposit due to confirm a booking. Rounded up so a deposit is never under-collected, capped at the total. */
export function depositFor(total: Paise, depositBps: number): Paise {
  const deposit = percentOf(total, depositBps, "up");
  return deposit > total ? total : deposit;
}

/** 123456700n -> "Rs 12,34,567" (Indian digit grouping); paise are shown only when non-zero. */
export function formatINR(amount: Paise): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const grouped = new Intl.NumberFormat("en-IN").format(abs / 100n);
  const paise = abs % 100n;
  const fraction = paise === 0n ? "" : `.${paise.toString().padStart(2, "0")}`;
  return `${negative ? "-" : ""}\u20B9${grouped}${fraction}`;
}
