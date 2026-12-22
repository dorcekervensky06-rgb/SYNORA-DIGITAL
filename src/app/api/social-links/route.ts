import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";

export const dynamic = "force-dynamic";

const platforms = ["facebook", "instagram", "tiktok", "linkedin"] as const;
type Platform = typeof platforms[number];

export async function GET() {
  try {
    const admin = await getAdminIdentity();
    const supabase = await createClient();
    let query = supabase.from("site_social_links")
      .select("platform,url,is_active,updated_at")
      .order("platform", { ascending: true });
    if (!admin) query = query.eq("is_active", true);
    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ links: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Impossible de charger les réseaux sociaux." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const admin = await getAdminIdentity();
  if (!admin) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });

  try {
    const body = await request.json();
    if (!Array.isArray(body.links) || body.links.length > 4) {
      return NextResponse.json({ error: "Liste de réseaux sociaux invalide." }, { status: 400 });
    }
    const links = body.links.map((item: unknown) => {
      if (!item || typeof item !== "object") throw new Error("Entrée invalide.");
      const row = item as Record<string, unknown>;
      const platform = row.platform;
      const url = typeof row.url === "string" ? row.url.trim() : "";
      const isActive = row.is_active === true;
      if (typeof platform !== "string" || !platforms.includes(platform as Platform) || url.length > 500) {
        throw new Error("Plateforme ou adresse invalide.");
      }
      if (isActive) {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:") throw new Error("Les liens doivent utiliser HTTPS.");
      }
      return { platform, url, is_active: isActive && Boolean(url), updated_by: admin.user.id, updated_at: new Date().toISOString() };
    });
    const supabase = await createClient();
    const { data, error } = await supabase.from("site_social_links")
      .upsert(links, { onConflict: "platform" })
      .select("platform,url,is_active,updated_at")
      .order("platform", { ascending: true });
    if (error) throw error;
    return NextResponse.json({ ok: true, links: data ?? [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Mise à jour impossible." }, { status: 400 });
  }
}
