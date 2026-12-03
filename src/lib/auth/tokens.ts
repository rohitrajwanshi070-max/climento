import { createHash, randomBytes } from "node:crypto";

/** A random, URL-safe secret (256 bits by default) for sessions, email verification and password reset. */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Only this hash is stored in the database, never the token itself, so a database leak does not hand out
 * working sessions or reset links. SHA-256 is enough because the tokens are random, not human-chosen.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
