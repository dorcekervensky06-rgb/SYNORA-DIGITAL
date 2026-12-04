import { NextRequest, NextResponse } from "next/server";
import { hasAdminGateAccess } from "@/lib/admin-gate";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await hasAdminGateAccess())) {
    return NextResponse.json({ error: "Session administrateur expirée." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body || !["user", "admin"].includes(body.role)) {
      return NextResponse.json({ error: "Rôle invalide." }, { status: 400 });
    }

    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase.rpc("admin_set_user_role", {
      target_user_id: id,
      target_role: body.role
    });

    if (error) {
      if (error.code === "23514") {
        return NextResponse.json({ error: "Le dernier administrateur ne peut pas être rétrogradé." }, { status: 409 });
      }
      if (error.code === "P0002") {
        return NextResponse.json({ error: "Utilisateur introuvable ou profil absent." }, { status: 404 });
      }
      throw error;
    }

    return NextResponse.json({ user: data?.[0] ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin role update failed", error);
    return NextResponse.json({ error: "Impossible de modifier ce rôle. Vérifiez la migration d’administration." }, { status: 503 });
  }
}
