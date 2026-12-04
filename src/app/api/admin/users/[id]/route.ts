import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .single();

    if (profileError || profile?.role !== "admin") {
      return NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403 });
    }

    const { id } = await context.params;
    if (!id || id === authData.user.id) {
      return NextResponse.json({ error: "Vous ne pouvez pas modifier votre propre rôle." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body || !["user", "admin"].includes(body.role)) {
      return NextResponse.json({ error: "Rôle invalide." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ role: body.role })
      .eq("id", id)
      .select("id, role")
      .single();

    if (error) {
      return NextResponse.json({ error: "Impossible de modifier ce rôle." }, { status: 400 });
    }

    return NextResponse.json({ user: data });
  } catch {
    return NextResponse.json({ error: "Une erreur interne est survenue." }, { status: 500 });
  }
}
