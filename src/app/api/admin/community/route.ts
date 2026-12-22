import { NextRequest, NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });
  try {
    const db = createAdminSupabaseClient();
    const [announcements, campaigns] = await Promise.all([
      db.from("announcements").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("donation_campaigns").select("*").order("created_at", { ascending: false }).limit(100)
    ]);
    if (announcements.error || campaigns.error) throw announcements.error || campaigns.error;
    return NextResponse.json({ announcements: announcements.data ?? [], campaigns: campaigns.data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin community GET:", error);
    return NextResponse.json({ error: "Impossible de charger les outils communautaires." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });
  try {
    const body = await request.json();
    const kind = body.kind === "campaign" ? "campaign" : body.kind === "announcement" ? "announcement" : null;
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const status = body.status === "published" ? "published" : "draft";
    if (!kind || title.length < 3 || title.length > 180 || description.length < 5 || description.length > 10000) {
      return NextResponse.json({ error: "Titre ou contenu invalide." }, { status: 400 });
    }
    const db = createAdminSupabaseClient();
    if (kind === "announcement") {
      const category = ["information","maintenance","event","new_content"].includes(body.category) ? body.category : "information";
      const { data, error } = await db.from("announcements").insert({
        title, body: description, category, status, published_at: status === "published" ? new Date().toISOString() : null, created_by: identity.user.id
      }).select("*").single();
      if (error) throw error;
      if (status === "published") {
        const { data: users, error: usersError } = await db.from("profiles").select("id");
        if (usersError) throw usersError;
        const notifications = (users ?? []).map(user => ({ user_id: user.id, announcement_id: data.id, title, body: description, notification_type: category }));
        for (let i = 0; i < notifications.length; i += 500) {
          const { error: notificationError } = await db.from("user_notifications").upsert(notifications.slice(i, i + 500), { onConflict: "user_id,announcement_id", ignoreDuplicates: true });
          if (notificationError) throw notificationError;
        }
      }
      return NextResponse.json({ item: data });
    }
    const goalAmount = body.goal_amount === "" || body.goal_amount == null ? null : Number(body.goal_amount);
    const currency = body.currency === "HTG" ? "HTG" : "USD";
    if (goalAmount !== null && (!Number.isFinite(goalAmount) || goalAmount < 0)) return NextResponse.json({ error: "Objectif de collecte invalide." }, { status: 400 });
    const instructions = typeof body.public_instructions === "string" ? body.public_instructions.trim() : "";
    const { data, error } = await db.from("donation_campaigns").insert({
      title, description, goal_amount: goalAmount, currency, status, public_instructions: instructions || null, created_by: identity.user.id
    }).select("*").single();
    if (error) throw error;
    return NextResponse.json({ item: data });
  } catch (error) {
    console.error("Admin community POST:", error);
    return NextResponse.json({ error: "La création n’a pas abouti. Vérifiez les données et réessayez." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const identity = await getAdminIdentity();
  if (!identity) return NextResponse.json({ error: "Accès administrateur requis." }, { status: 401 });
  try {
    const body = await request.json();
    const kind = body.kind === "campaign" ? "campaign" : body.kind === "announcement" ? "announcement" : null;
    const id = typeof body.id === "string" ? body.id : "";
    const status = typeof body.status === "string" ? body.status : "";
    const allowed = kind === "campaign" ? ["draft","published","closed"] : ["draft","published","archived"];
    if (!kind || !id || !allowed.includes(status)) return NextResponse.json({ error: "Mise à jour invalide." }, { status: 400 });
    const db = createAdminSupabaseClient();
    const table = kind === "campaign" ? "donation_campaigns" : "announcements";
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (kind === "announcement" && status === "published") patch.published_at = new Date().toISOString();
    const { data, error } = await db.from(table).update(patch).eq("id", id).select("*").single();
    if (error) throw error;
    if (kind === "announcement" && status === "published") {
      const { data: users, error: usersError } = await db.from("profiles").select("id");
      if (usersError) throw usersError;
      const notifications = (users ?? []).map(user => ({ user_id: user.id, announcement_id: data.id, title: data.title, body: data.body, notification_type: data.category }));
      for (let i = 0; i < notifications.length; i += 500) {
        const { error: notificationError } = await db.from("user_notifications").upsert(notifications.slice(i, i + 500), { onConflict: "user_id,announcement_id", ignoreDuplicates: true });
        if (notificationError) throw notificationError;
      }
    }
    return NextResponse.json({ item: data });
  } catch (error) {
    console.error("Admin community PATCH:", error);
    return NextResponse.json({ error: "La mise à jour n’a pas abouti." }, { status: 503 });
  }
}
