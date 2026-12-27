import { NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const identity = await getAdminIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Connectez-vous avec un compte administrateur autorisé." }, { status: 401 });
  }

  try {
    const supabase = createAdminSupabaseClient();
    const [overviewResult, usersResult, auditResult, feedbackReceived, feedbackInProgress, publishedAnnouncements, activityResult] = await Promise.all([
      supabase.rpc("admin_dashboard_overview"),
      supabase.rpc("admin_user_directory"),
      supabase.from("admin_audit_logs")
        .select("id, actor_user_id, target_user_id, action, previous_role, new_role, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("user_feedback").select("id", { count: "exact", head: true }).eq("status", "received"),
      supabase.from("user_feedback").select("id", { count: "exact", head: true }).eq("status", "in_progress"),
      supabase.from("announcements").select("id", { count: "exact", head: true }).eq("status", "published"),
      supabase.from("activity_events").select("id, user_id, session_id, module, event_type, metadata, created_at").order("created_at", { ascending: false }).limit(250)
    ]);

    if (overviewResult.error || usersResult.error || auditResult.error || feedbackReceived.error || feedbackInProgress.error || publishedAnnouncements.error || activityResult.error) {
      console.error("Admin dashboard query failed",
        overviewResult.error?.message, usersResult.error?.message, auditResult.error?.message);
      return NextResponse.json({ error: "Impossible de charger les données administratives." }, { status: 503 });
    }

    return NextResponse.json({
      currentUser: { email: identity.user.email, displayName: identity.displayName, role: identity.role },
      overview: overviewResult.data?.[0] ?? null,
      users: usersResult.data ?? [],
      auditLogs: auditResult.data ?? [],
      community: { feedbackReceived: feedbackReceived.count ?? 0, feedbackInProgress: feedbackInProgress.count ?? 0, publishedAnnouncements: publishedAnnouncements.count ?? 0 },
      activityEvents: activityResult.data ?? []
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("Admin dashboard unavailable", error);
    return NextResponse.json({ error: "Service d’administration indisponible." }, { status: 503 });
  }
}
