import { describe, expect, it } from "vitest";
import { formatBasisPoints, parsePercentInput } from "@/lib/platform-settings-values";

describe("platform percentage settings", () => {
  it.each([
    ["0", 0],
    ["0.01", 1],
    ["1.2", 120],
    ["10.00", 1000],
    ["100", 10_000],
    [" 12.50 ", 1250],
  ] as const)("converts %s percent to integer basis points", (value, expected) => {
    expect(parsePercentInput(value)).toBe(expected);
  });

  it.each(["", "-1", "+1", "100.01", "101", "1.234", "1e2", "NaN"])(
    "rejects invalid percentage %s",
    (value) => expect(parsePercentInput(value)).toBeNull(),
  );

  it("formats integer basis points as a percentage", () => {
    expect(formatBasisPoints(1250)).toBe("12.50");
    expect(formatBasisPoints(1)).toBe("0.01");
  });
});
