import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_GATE_COOKIE = "synora_admin_gate";
const COOKIE_MAX_AGE = 30 * 60;
const TOKEN_PURPOSE = "SYNORA_ADMIN_GATE_V2";

function sign(timestamp: string, secret: string) {
  return createHmac("sha256", secret).update(`${TOKEN_PURPOSE}:${timestamp}`).digest("base64url");
}

export function isValidAdminGateToken(token: string | undefined) {
  const secret = process.env.ADMIN_ACCESS_KEY;
  if (!secret || !token) return false;

  const [timestamp, signature, extra] = token.split(".");
  if (!timestamp || !signature || extra) return false;
  const issuedAt = Number(timestamp);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(issuedAt) || issuedAt > now + 30 || now - issuedAt > COOKIE_MAX_AGE) return false;

  const expected = Buffer.from(sign(timestamp, secret));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function hasAdminGateAccess() {
  const cookieStore = await cookies();
  return isValidAdminGateToken(cookieStore.get(ADMIN_GATE_COOKIE)?.value);
}

export function createAdminGateToken() {
  const secret = process.env.ADMIN_ACCESS_KEY;
  if (!secret) return null;
  const timestamp = String(Math.floor(Date.now() / 1000));
  return `${timestamp}.${sign(timestamp, secret)}`;
}

export const adminGateCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: COOKIE_MAX_AGE
};
