import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createServiceRoleClient, isAllowedOwner } from "@/lib/admin";
import { hasAdminSecondFactor } from "@/lib/admin-second-factor";

export async function POST(request: Request) {
  const auth = await createSupabaseServerClient();
  const { data: { user } } = await auth.auth.getUser();

  if (!user || !isAllowedOwner(user.email)) {
    return NextResponse.json({ error: "Accès non autorisé." }, { status: 401 });
  }

  if (!(await hasAdminSecondFactor(user.id))) return NextResponse.json({ error: "Vérification administrateur requise." }, { status: 403 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 503 });
  }

  const db = createServiceRoleClient();
  const { data: actor, error: actorError } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (actorError || actor?.role !== "owner") {
    return NextResponse.json({ error: "Seul le propriétaire peut gérer les administrateurs." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { userId?: unknown; role?: unknown } | null;
  const targetUserId = typeof body?.userId === "string" ? body.userId : "";
  const targetRole = body?.role;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)
      || (targetRole !== "admin" && targetRole !== "user")) {
    return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  }

  const { error } = await db.rpc("admin_set_user_role", {
    target_user_id: targetUserId,
    target_role: targetRole,
    actor_user_id: user.id,
  });

  if (error) {
    return NextResponse.json({ error: "La modification du rôle a été refusée par la base de données." }, { status: 409 });
  }

  return NextResponse.json({ success: true });
}
