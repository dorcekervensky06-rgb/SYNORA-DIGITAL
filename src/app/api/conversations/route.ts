import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Connectez-vous pour consulter votre historique." }, { status: 401 });
    const { data, error } = await supabase.from("conversations")
      .select("id,title,module,created_at,updated_at,messages(id,role,content,created_at)")
      .eq("user_id", user.id).eq("module", "ai")
      .order("updated_at", { ascending: false }).order("created_at", { ascending: true, foreignTable: "messages" }).limit(30);
    if (error) throw error;
    return NextResponse.json({ conversations: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Impossible de charger l’historique." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    if (typeof id !== "string") return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
    const { error } = await supabase.from("conversations").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
  }
}
