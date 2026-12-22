import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createServiceRoleClient, isAllowedOwner } from "@/lib/admin";

const NAME = "synora_parameters_session";
const ttl = 8 * 60 * 60;
function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
function sessionSecret() { return process.env.SYNORA_ADMIN_ACCESS_CODE || ""; }

export async function createAdminSession(email: string, userId: string) {
  const secret = sessionSecret();
  if (secret.length < 12) throw new Error("Configuration du code administrateur absente.");
  const exp = String(Math.floor(Date.now() / 1000) + ttl);
  const payload = Buffer.from(JSON.stringify({ email, userId, exp })).toString("base64url");
  (await cookies()).set(NAME, payload + "." + sign(payload, secret), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/", maxAge: ttl,
  });
}
export async function getAdminSession() {
  const secret = sessionSecret();
  if (secret.length < 12) return null;
  const raw = (await cookies()).get(NAME)?.value || "";
  const [payload, mac] = raw.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload, secret), "hex");
  const actual = Buffer.from(mac, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { email: string; userId: string; exp: string };
    if (!data.email || !data.userId || Number(data.exp) <= Math.floor(Date.now() / 1000) || !isAllowedOwner(data.email)) return null;
    const db = createServiceRoleClient();
    const { data: profile, error } = await db.from("profiles").select("role").eq("id", data.userId).maybeSingle();
    if (error || !profile || !["owner", "admin"].includes(String(profile.role))) return null;
    return { id: data.userId, email: data.email, role: String(profile.role) };
  } catch { return null; }
}
export async function clearAdminSession() {
  (await cookies()).set(NAME, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/", maxAge: 0,
  });
}
