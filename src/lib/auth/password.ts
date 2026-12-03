import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

/**
 * Password hashing with scrypt from Node's standard library, so there is no native package to install.
 * Parameters follow the OWASP Password Storage Cheat Sheet (N=2^15, r=8, p=3, about 32 MiB). They are stored
 * inside every hash, so they can be raised later: old hashes keep working and needsRehash() tells the login
 * code to upgrade them after the next successful sign-in.
 *
 * Format: scrypt$N$r$p$<salt base64url>$<hash base64url>
 */
const CURRENT = { N: 32768, r: 8, p: 3 } as const;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const MAX_MEMORY = 128 * 1024 * 1024;
const PREFIX = "scrypt";

interface ScryptParams {
  N: number;
  r: number;
  p: number;
}

function derive(password: string, salt: Buffer, params: ScryptParams, keyLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password.normalize("NFKC"),
      salt,
      keyLength,
      { N: params.N, r: params.r, p: params.p, maxmem: MAX_MEMORY },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, CURRENT, KEY_LENGTH);
  return [PREFIX, CURRENT.N, CURRENT.r, CURRENT.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

function parseHash(stored: string): { params: ScryptParams; salt: Buffer; key: Buffer } | null {
  const [prefix, nRaw, rRaw, pRaw, saltRaw, keyRaw, ...extra] = stored.split("$");
  if (prefix !== PREFIX || extra.length > 0 || !nRaw || !rRaw || !pRaw || !saltRaw || !keyRaw) return null;

  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  const validN = Number.isInteger(N) && N >= 1024 && N <= 1 << 20 && (N & (N - 1)) === 0;
  const validR = Number.isInteger(r) && r >= 1 && r <= 32;
  const validP = Number.isInteger(p) && p >= 1 && p <= 16;
  if (!validN || !validR || !validP || 128 * N * r > MAX_MEMORY) return null;

  const salt = Buffer.from(saltRaw, "base64url");
  const key = Buffer.from(keyRaw, "base64url");
  if (salt.length < 8 || key.length < 16) return null;
  return { params: { N, r, p }, salt, key };
}

/** True when the password matches. A malformed stored hash never matches (and never throws). */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored);
  if (!parsed) return false;
  const key = await derive(password, parsed.salt, parsed.params, parsed.key.length);
  return key.length === parsed.key.length && timingSafeEqual(key, parsed.key);
}

/** True when the hash uses weaker parameters than today's and should be recomputed after a successful login. */
export function needsRehash(stored: string): boolean {
  const parsed = parseHash(stored);
  if (!parsed) return true;
  return parsed.params.N !== CURRENT.N || parsed.params.r !== CURRENT.r || parsed.params.p !== CURRENT.p;
}

let dummyHash: Promise<string> | undefined;

/**
 * Spends the same time as a real check. Called when the email is unknown, so response time does not reveal
 * which email addresses have accounts.
 */
export async function verifyAgainstDummy(password: string): Promise<void> {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  await verifyPassword(password, await dummyHash);
}
