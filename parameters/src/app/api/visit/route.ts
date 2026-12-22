import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Base de données non configurée.");
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

function formatStats(data: unknown) {
  const row = Array.isArray(data) ? data[0] : data;
  const stats = row as { total_visits?: number | string; unique_visitors?: number | string } | null;
  return {
    total_visits: Number(stats?.total_visits || 0),
    unique_visitors: Number(stats?.unique_visitors || 0),
  };
}

export async function GET() {
  try {
    const { data, error } = await database().rpc("parameters_visit_stats");
    if (error) throw error;
    return NextResponse.json(formatStats(data), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Statistiques indisponibles." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { visitorId?: unknown } | null;
  const visitorId = typeof body?.visitorId === "string" ? body.visitorId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visitorId)) {
    return NextResponse.json({ error: "Identifiant de visite invalide." }, { status: 400 });
  }

  try {
    const visitorHash = createHash("sha256").update(visitorId).digest("hex");
    const { data, error } = await database().rpc("parameters_record_visit", { p_visitor_hash: visitorHash });
    if (error) throw error;
    return NextResponse.json(formatStats(data), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Impossible d’enregistrer la visite." }, { status: 503 });
  }
}
