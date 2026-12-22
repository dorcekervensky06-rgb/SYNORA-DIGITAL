import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function visitorHash(request: Request, secret: string) {
  const headers = request.headers;
  const ip = headers.get("x-nf-client-connection-ip")
    || headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "ip-indisponible";
  const agent = headers.get("user-agent") || "agent-indisponible";
  return createHmac("sha256", secret).update(ip + "\n" + agent).digest("hex");
}

async function readStats() {
  const db = createServiceRoleClient();
  const { data, error } = await db.rpc("parameters_visit_stats");
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return {
    total_visits: Number(row?.total_visits || 0),
    unique_visitors: Number(row?.unique_visitors || 0),
  };
}

export async function GET() {
  try {
    return NextResponse.json(await readStats(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Statistiques indisponibles." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return NextResponse.json({ error: "Service indisponible." }, { status: 503 });

  try {
    const db = createServiceRoleClient();
    const { error } = await db.from("parameters_page_views").insert({
      visitor_hash: visitorHash(request, secret),
    });
    if (error) throw error;
    return NextResponse.json(await readStats(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Impossible d’enregistrer la visite." }, { status: 503 });
  }
}
