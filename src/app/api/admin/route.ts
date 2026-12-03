import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Connexion administrateur requise." }, { status: 401 });
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "admin") return NextResponse.json({ error: "Accès réservé à l’administration." }, { status: 403 });

    const { data: metrics, error: metricsError } = await supabase.rpc("admin_dashboard_metrics");
    if (metricsError) throw metricsError;
    const [users, books, documents] = await Promise.all([
      supabase.from("profiles").select("id,display_name,role,created_at").order("created_at", { ascending: false }).limit(20),
      supabase.from("books").select("id,title,source_name,is_published").order("created_at", { ascending: false }).limit(20),
      supabase.from("documents").select("id,title,file_name,processing_status,created_at").order("created_at", { ascending: false }).limit(20)
    ]);
    return NextResponse.json({
      metrics: metrics?.[0] ?? null,
      users: users.data ?? [], books: books.data ?? [], documents: documents.data ?? []
    });
  } catch {
    return NextResponse.json({ error: "Impossible de charger le tableau de bord administrateur." }, { status: 500 });
  }
}
