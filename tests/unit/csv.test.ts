import { describe, expect, it } from "vitest";
import { escapeCsvCell, serializeCsv } from "@/lib/csv";

describe("CSV serialization", () => {
  it.each(["=1+1", "+SUM(A1:A2)", "-1+2", "@SUM(A1)", "  =1+1", "\t=1+1", "\r=1+1", "\n=1+1"])(
    "neutralizes spreadsheet formula prefix %j",
    (value) => {
      expect(escapeCsvCell(value)).toBe(`"'${value.replace(/"/g, '""')}"`);
    },
  );

  it("quotes commas, quotes and line breaks using CSV escaping", () => {
    expect(escapeCsvCell('Studio, "North"')).toBe('"Studio, ""North"""');
    expect(escapeCsvCell("line 1\nline 2")).toBe('"\'line 1\nline 2"');
  });

  it("preserves ordinary values and serializes rows with CRLF", () => {
    expect(escapeCsvCell("CLIMENTO-123")).toBe('"CLIMENTO-123"');
    expect(serializeCsv([["Name", "Amount"], ["Studio", 1250], [null, undefined]])).toBe(
      '"Name","Amount"\r\n"Studio","1250"\r\n"",""\r\n',
    );
  });
});
