import { NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });

  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.from("admin_audit_logs")
    .select("id, actor_user_id, target_user_id, action, previous_role, new_role, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Admin audit log read failed", error.message);
    return NextResponse.json({ error: "Journal administratif indisponible." }, { status: 503 });
  }
  return NextResponse.json({ logs: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
