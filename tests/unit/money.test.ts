import { describe, expect, it } from "vitest";
import {
  bpsToPercentString,
  depositFor,
  formatINR,
  MoneyError,
  parsePercentToBps,
  parseRupees,
  percentOf,
  splitCommission,
  sum,
  toDecimalString,
} from "@/lib/money";

describe("parseRupees / toDecimalString", () => {
  it("parses whole and fractional rupees exactly", () => {
    expect(parseRupees("1234")).toBe(123400n);
    expect(parseRupees("1234.5")).toBe(123450n);
    expect(parseRupees("0.07")).toBe(7n);
    expect(parseRupees(" 25000.00 ")).toBe(2500000n);
  });

  it("round-trips through the decimal string Prisma stores", () => {
    for (const value of ["0.00", "0.01", "19.99", "100.00", "9999999999.99"]) {
      expect(toDecimalString(parseRupees(value))).toBe(value);
    }
  });

  it("avoids the classic float errors", () => {
    expect(sum([parseRupees("0.10"), parseRupees("0.20")])).toBe(parseRupees("0.30"));
  });

  it("rejects malformed amounts", () => {
    for (const bad of ["", "-5", "1e3", "1,000", "12.345", "abc", "12345678901"]) {
      expect(() => parseRupees(bad)).toThrow(MoneyError);
    }
  });
});

describe("percentages", () => {
  it("converts percent strings to basis points", () => {
    expect(parsePercentToBps("12.5")).toBe(1250);
    expect(parsePercentToBps("30")).toBe(3000);
    expect(parsePercentToBps("100")).toBe(10000);
    expect(parsePercentToBps("0.01")).toBe(1);
    expect(bpsToPercentString(1250)).toBe("12.50");
  });

  it("rejects out-of-range percentages", () => {
    expect(() => parsePercentToBps("100.01")).toThrow(MoneyError);
    expect(() => parsePercentToBps("-1")).toThrow(MoneyError);
  });

  it("applies rounding modes explicitly", () => {
    // 10.5% of Rs 0.99 = 10.395 paise
    expect(percentOf(99n, 1050, "down")).toBe(10n);
    expect(percentOf(99n, 1050, "up")).toBe(11n);
    expect(percentOf(99n, 1050, "half-up")).toBe(10n);
    // exactly half rounds up
    expect(percentOf(5n, 5000, "half-up")).toBe(3n);
  });
});

describe("commission and deposit", () => {
  it("commission plus net always equals the total", () => {
    for (const total of [1n, 99n, 12345n, 2500000n, 99999999n]) {
      for (const rate of [0, 1, 825, 1000, 1250, 10000]) {
        const { commission, net } = splitCommission(total, rate);
        expect(commission + net).toBe(total);
      }
    }
  });

  it("computes a 10% commission on Rs 25,000", () => {
    const { commission, net } = splitCommission(parseRupees("25000"), 1000);
    expect(toDecimalString(commission)).toBe("2500.00");
    expect(toDecimalString(net)).toBe("22500.00");
  });

  it("rounds deposits up and never exceeds the total", () => {
    expect(toDecimalString(depositFor(parseRupees("25000"), 3000))).toBe("7500.00");
    expect(depositFor(10n, 3333)).toBe(4n);
    expect(depositFor(100n, 10000)).toBe(100n);
  });
});

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR(parseRupees("1234567"))).toBe("\u20B912,34,567");
    expect(formatINR(parseRupees("999"))).toBe("\u20B9999");
  });

  it("shows paise only when present", () => {
    expect(formatINR(parseRupees("1499.50"))).toBe("\u20B91,499.50");
    expect(formatINR(0n)).toBe("\u20B90");
  });
});
