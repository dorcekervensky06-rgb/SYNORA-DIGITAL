import { NextRequest, NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statuses = ["received", "in_progress", "resolved", "closed"] as const;

export async function GET() {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });
  try {
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase.from("user_feedback")
      .select("id,user_id,feedback_type,subject,message,status,admin_response,created_at,updated_at")
      .order("created_at", { ascending: false }).limit(250);
    if (error) throw error;
    return NextResponse.json({ items: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin feedback GET failed", error);
    return NextResponse.json({ error: "Impossible de charger les retours." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });
  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const status = statuses.includes(body.status) ? body.status : null;
    const adminResponse = typeof body.admin_response === "string" ? body.admin_response.trim() : "";
    if (!id || !status || adminResponse.length > 5000) {
      return NextResponse.json({ error: "Données de mise à jour invalides." }, { status: 400 });
    }
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase.from("user_feedback")
      .update({ status, admin_response: adminResponse || null, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id,user_id,feedback_type,subject,message,status,admin_response,created_at,updated_at")
      .single();
    if (error) throw error;
    return NextResponse.json({ item: data });
  } catch (error) {
    console.error("Admin feedback PATCH failed", error);
    return NextResponse.json({ error: "La mise à jour du retour a échoué." }, { status: 503 });
  }
}
