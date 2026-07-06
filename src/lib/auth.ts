import crypto from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Minimal, dependency-free credentials auth:
 *  - passwords hashed with scrypt (random salt, stored as "salt:hash")
 *  - sessions are HMAC-SHA256-signed tokens in an httpOnly cookie
 *    (payload.signature, both base64url), verified statelessly.
 */

export const SESSION_COOKIE = "dg_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export const USERNAME_PATTERN = /^[a-z0-9_-]{3,20}$/;
export const MIN_PASSWORD_LENGTH = 6;

function requireSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set. Add it to your .env file.");
  }
  return secret;
}

// ------------------------------------------------------------ passwords

function scryptHex(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, buf) =>
      err ? reject(err) : resolve(buf.toString("hex"))
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${await scryptHex(password, salt)}`;
}

export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = await scryptHex(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(candidate, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ------------------------------------------------------------- sessions

export function createSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      u: username,
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    })
  ).toString("base64url");
  const signature = crypto
    .createHmac("sha256", requireSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

/** Returns the username for a valid, unexpired token; null otherwise. */
export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = crypto
    .createHmac("sha256", requireSecret())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.u !== "string") return null;
    if (typeof data.exp !== "number" || data.exp < Date.now() / 1000) {
      return null;
    }
    return data.u;
  } catch {
    return null;
  }
}

/** Username of the signed-in user making this request, or null. */
export function getSessionUsername(req: NextRequest): string | null {
  return verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
}

/**
 * Cookie settings for the session. `secure` is intentionally omitted so
 * the app also works self-hosted over plain http on a LAN; add it if you
 * deploy behind https on the public internet.
 */
export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};
