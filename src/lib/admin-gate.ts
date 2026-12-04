import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_GATE_COOKIE = "synora_admin_gate";
const COOKIE_MAX_AGE = 30 * 60;

function expectedToken() {
  const secret = process.env.ADMIN_ACCESS_KEY;
  if (!secret) return null;
  return createHmac("sha256", secret).update("SYNORA_ADMIN_GATE_V1").digest("base64url");
}

export function isValidAdminGateToken(token: string | undefined) {
  const expected = expectedToken();
  if (!expected || !token) return false;
  const actualBuffer = Buffer.from(token);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

export async function hasAdminGateAccess() {
  const cookieStore = await cookies();
  return isValidAdminGateToken(cookieStore.get(ADMIN_GATE_COOKIE)?.value);
}

export function createAdminGateToken() {
  return expectedToken();
}

export const adminGateCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: COOKIE_MAX_AGE
};
