import { NextResponse } from "next/server";
import { hasAdminGateAccess } from "@/lib/admin-gate";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await hasAdminGateAccess())) {
    return NextResponse.json({ error: "Session administrateur expirée." }, { status: 401 });
  }

  try {
    const supabase = createAdminSupabaseClient();
    const [overviewResult, usersResult] = await Promise.all([
      supabase.rpc("admin_dashboard_overview"),
      supabase.rpc("admin_user_directory")
    ]);

    if (overviewResult.error || usersResult.error) {
      console.error("Admin dashboard query failed", overviewResult.error?.message, usersResult.error?.message);
      return NextResponse.json({
        error: "Impossible de charger les données. Vérifiez que la migration d’administration est appliquée."
      }, { status: 503 });
    }

    return NextResponse.json({
      overview: overviewResult.data?.[0] ?? null,
      users: usersResult.data ?? []
    }, {
      headers: { "Cache-Control": "no-store, max-age=0" }
    });
  } catch (error) {
    console.error("Admin dashboard unavailable", error);
    return NextResponse.json({ error: "Service d’administration indisponible." }, { status: 503 });
  }
}
