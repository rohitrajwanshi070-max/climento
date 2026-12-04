import { describe, expect, it } from "vitest";
import { isMessageRead } from "@/lib/message-read-state";

describe("booking message read receipts", () => {
  const messageAt = new Date("2026-12-03T10:00:00.000Z");

  it("marks a message read when the participant cursor is later", () => {
    expect(isMessageRead(messageAt, new Date("2026-12-03T10:01:00.000Z"))).toBe(true);
  });

  it("marks a message read when the cursor is exactly at the message time", () => {
    expect(isMessageRead(messageAt, new Date(messageAt))).toBe(true);
  });

  it("does not mark a message read when the cursor is earlier", () => {
    expect(isMessageRead(messageAt, new Date("2026-12-03T09:59:59.999Z"))).toBe(false);
  });

  it("does not mark a message read when no cursor exists", () => {
    expect(isMessageRead(messageAt, null)).toBe(false);
  });
});
