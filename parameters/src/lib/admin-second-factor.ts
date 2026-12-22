import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

const COOKIE_NAME = "synora_admin_factor";
const MAX_AGE_SECONDS = 8 * 60 * 60;

function signature(userId: string, expiresAt: string, secret: string) {
  return createHmac("sha256", secret).update(userId + ":" + expiresAt).digest("hex");
}

export async function hasAdminSecondFactor(userId: string): Promise<boolean> {
  const secret = process.env.PARAMETERS_ADMIN_ACCESS_CODE;
  if (!secret || secret.length < 12) return false;
  const value = (await cookies()).get(COOKIE_NAME)?.value || "";
  const [expiresAt, supplied] = value.split(".");
  if (!expiresAt || !supplied || !/^\d+$/.test(expiresAt) || Number(expiresAt) <= Math.floor(Date.now() / 1000)) return false;
  const expected = signature(userId, expiresAt, secret);
  const a = Buffer.from(supplied, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function setAdminSecondFactor(response: NextResponse, userId: string) {
  const secret = process.env.PARAMETERS_ADMIN_ACCESS_CODE;
  if (!secret || secret.length < 12) throw new Error("PARAMETERS_ADMIN_ACCESS_CODE doit contenir au moins 12 caractères.");
  const expiresAt = String(Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS);
  response.cookies.set(COOKIE_NAME, expiresAt + "." + signature(userId, expiresAt, secret), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/", maxAge: MAX_AGE_SECONDS,
  });
}

export function clearAdminSecondFactor(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}
