import { scryptSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashPassword, needsRehash, verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";

describe("password hashing (scrypt)", () => {
  it("stores the parameters, a random salt and the hash in one string", async () => {
    const hash = await hashPassword("correct horse battery 42");
    expect(hash.startsWith("scrypt$32768$8$3$")).toBe(true);
    expect(hash.split("$")).toHaveLength(6);
    expect(hash.includes("correct horse")).toBe(false);
  }, 30_000);

  it("accepts the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse battery 42");
    expect(await verifyPassword("correct horse battery 42", hash)).toBe(true);
    expect(await verifyPassword("correct horse battery 43", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  }, 30_000);

  it("uses a different salt every time", async () => {
    const [a, b] = await Promise.all([hashPassword("same password 1"), hashPassword("same password 1")]);
    expect(a === b).toBe(false);
    expect(await verifyPassword("same password 1", a)).toBe(true);
    expect(await verifyPassword("same password 1", b)).toBe(true);
  }, 30_000);

  it("treats visually identical unicode forms as the same password", async () => {
    const composed = "p\u00e4ssword-123";
    const decomposed = "pa\u0308ssword-123";
    const hash = await hashPassword(composed);
    expect(await verifyPassword(decomposed, hash)).toBe(true);
  }, 30_000);

  it("never throws on a malformed or hostile stored hash", async () => {
    for (const bad of ["", "nonsense", "scrypt$1$1$1$a$b", "bcrypt$x", "scrypt$32768$8$3$AAAA", "scrypt$1073741824$8$1$AAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAA"]) {
      expect(await verifyPassword("whatever-123", bad)).toBe(false);
    }
  });

  it("flags hashes made with older parameters for upgrade", async () => {
    const current = await hashPassword("upgrade me 123");
    expect(needsRehash(current)).toBe(false);

    const salt = Buffer.from("0123456789abcdef");
    const key = scryptSync("upgrade me 123", salt, 64, { N: 16384, r: 8, p: 1 });
    const old = ["scrypt", 16384, 8, 1, salt.toString("base64url"), key.toString("base64url")].join("$");
    expect(needsRehash(old)).toBe(true);
    expect(await verifyPassword("upgrade me 123", old)).toBe(true);
    expect(needsRehash("garbage")).toBe(true);
  }, 30_000);

  it("can run the equal-time dummy check", async () => {
    await verifyAgainstDummy("anything at all");
    expect(true).toBe(true);
  }, 30_000);
});
