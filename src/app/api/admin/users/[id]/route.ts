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

    if (body.role === "user") {
      const { count, error: countError } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");
      if (countError) throw countError;
      if ((count ?? 0) <= 1) {
        return NextResponse.json({ error: "Le dernier administrateur ne peut pas être rétrogradé." }, { status: 409 });
      }
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ role: body.role })
      .eq("id", id)
      .select("id, role")
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Utilisateur introuvable ou profil absent." }, { status: 404 });

    return NextResponse.json({ user: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin role update failed", error);
    return NextResponse.json({ error: "Impossible de modifier ce rôle. Vérifiez la migration d’administration." }, { status: 503 });
  }
}
