import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-session";
import { createServiceRoleClient, isAllowedOwner } from "@/lib/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
 const user = await getAdminSession();
 if (!user || !isAllowedOwner(user.email)) return NextResponse.json({ error: "Accès non autorisé." }, { status: 401 });
 if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) return NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 503 });
 const db = createServiceRoleClient();
 const checks = await Promise.all([
  db.from("profiles").select("id", { count: "exact", head: true }),
  db.from("books").select("id", { count: "exact", head: true }),
  db.from("admin_workspace_records").select("id", { count: "exact", head: true }),
  db.from("admin_audit_logs").select("id", { count: "exact", head: true }),
  db.rpc("admin_dashboard_overview"),
  db.rpc("admin_user_directory"),
  db.auth.admin.listUsers({ page: 1, perPage: 1 })
 ]);
 const items = [
  { name: "Base Supabase Staging", status: checks[0].error ? "error" : "ok", detail: checks[0].error ? "La table des profils est inaccessible." : "Connexion aux profils réussie." },
  { name: "Catalogue Bibliothèque", status: checks[1].error ? "error" : "ok", detail: checks[1].error ? "La table books est inaccessible." : (checks[1].count ?? 0).toLocaleString("fr-FR") + " notices présentes." },
  { name: "Registres Parameters", status: checks[2].error ? "error" : "ok", detail: checks[2].error ? "Registre administratif inaccessible." : (checks[2].count ?? 0).toLocaleString("fr-FR") + " élément(s) enregistrés." },
  { name: "Journal administratif", status: checks[3].error ? "warning" : "ok", detail: checks[3].error ? "Journal inaccessible." : (checks[3].count ?? 0).toLocaleString("fr-FR") + " événement(s) conservé(s)." },
  { name: "Statistiques du tableau de bord", status: checks[4].error ? "error" : "ok", detail: checks[4].error ? "La fonction admin_dashboard_overview a échoué." : "Fonction SQL accessible." },
  { name: "Répertoire des utilisateurs", status: checks[5].error ? "error" : "ok", detail: checks[5].error ? "La fonction admin_user_directory a échoué." : "Répertoire accessible." },
  { name: "Service d’authentification", status: checks[6].error ? "error" : "ok", detail: checks[6].error ? "Le service Auth n’a pas répondu correctement." : "API Auth accessible." }
 ];
 return NextResponse.json({ checkedAt: new Date().toISOString(), environment: "Supabase Staging", checks: items, summary: { ok: items.filter(item => item.status === "ok").length, warning: items.filter(item => item.status === "warning").length, error: items.filter(item => item.status === "error").length } }, { headers: { "Cache-Control": "no-store" } });
}
