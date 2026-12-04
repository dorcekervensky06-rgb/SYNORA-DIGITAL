import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { ADMIN_GATE_COOKIE, adminGateCookieOptions, createAdminGateToken } from "@/lib/admin-gate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const configuredKey = process.env.ADMIN_ACCESS_KEY;
  if (!configuredKey) {
    return NextResponse.json({ error: "La clé d’accès administrateur n’est pas configurée." }, { status: 503 });
  }

  let submittedKey = "";
  try {
    const body = await request.json();
    submittedKey = typeof body?.key === "string" ? body.key : "";
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const submitted = Buffer.from(submittedKey);
  const expected = Buffer.from(configuredKey);
  const valid = submitted.length === expected.length && timingSafeEqual(submitted, expected);
  if (!valid) {
    return NextResponse.json({ error: "Clé incorrecte." }, { status: 401 });
  }

  const token = createAdminGateToken();
  if (!token) {
    return NextResponse.json({ error: "Configuration de sécurité indisponible." }, { status: 503 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(ADMIN_GATE_COOKIE, token, adminGateCookieOptions);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(ADMIN_GATE_COOKIE, "", { ...adminGateCookieOptions, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
