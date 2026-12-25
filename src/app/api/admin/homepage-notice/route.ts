import { NextRequest, NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SETTING_KEY = "homepage_registration_notice";

export async function GET() {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });
  try {
    const db = createAdminSupabaseClient();
    const { data, error } = await db.from("site_content_settings")
      .select("key,title,body,enabled,updated_at")
      .eq("key", SETTING_KEY).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ setting: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[admin/homepage-notice] read failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Impossible de charger le message d’accueil." }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });
  try {
    const payload = await request.json();
    const title = typeof payload.title === "string" ? payload.title.trim() : "";
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    const enabled = payload.enabled === true;
    if (!title || title.length > 160 || !body || body.length > 1200) {
      return NextResponse.json({ error: "Le titre (160 caractères) et le message (1 200 caractères) sont obligatoires." }, { status: 400 });
    }
    const db = createAdminSupabaseClient();
    const { data, error } = await db.from("site_content_settings").upsert({
      key: SETTING_KEY, title, body, enabled, updated_by: identity.user.id, updated_at: new Date().toISOString()
    }, { onConflict: "key" }).select("key,title,body,enabled,updated_at").single();
    if (error) throw error;
    return NextResponse.json({ setting: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[admin/homepage-notice] save failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Impossible d’enregistrer le message d’accueil." }, { status: 503 });
  }
}
