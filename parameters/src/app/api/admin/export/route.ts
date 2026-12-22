import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createServiceRoleClient, isAllowedOwner } from "@/lib/admin";
import { hasAdminSecondFactor } from "@/lib/admin-second-factor";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await createSupabaseServerClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user || !isAllowedOwner(user.email)) return new NextResponse("Accès non autorisé.", { status: 401 });
  if (!(await hasAdminSecondFactor(user.id))) return new NextResponse("Vérification administrateur requise.", { status: 403 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return new NextResponse("Configuration incomplète.", { status: 503 });

  const db = createServiceRoleClient();
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile || !["owner", "admin"].includes(profile.role)) return new NextResponse("Droits insuffisants.", { status: 403 });

  const checks = [
    ["Comptes utilisateurs", () => db.from("profiles").select("id", { count: "exact", head: true })],
    ["Livres et notices", () => db.from("books").select("id", { count: "exact", head: true })],
    ["Examens BAC", () => db.from("baccalaureat_exams").select("id", { count: "exact", head: true })],
    ["Examens TCHALA UEH", () => db.from("tchala_ueh_exams").select("id", { count: "exact", head: true })],
    ["Ressources SYNORA Héritage", () => db.from("eritaj_resources").select("id", { count: "exact", head: true })],
    ["Travaux académiques", () => db.from("eritaj_academic_works").select("id", { count: "exact", head: true })],
    ["Retours utilisateurs", () => db.from("user_feedback").select("id", { count: "exact", head: true })],
    ["Annonces", () => db.from("announcements").select("id", { count: "exact", head: true })],
    ["Notifications", () => db.from("user_notifications").select("id", { count: "exact", head: true })],
    ["Campagnes de dons", () => db.from("donation_campaigns").select("id", { count: "exact", head: true })],
  ] as const;

  const rows = await Promise.all(checks.map(async ([label, run]) => {
    const result = await run();
    return { label, count: result.error ? null : result.count, status: result.error ? "indisponible" : "ok" };
  }));
  const csv = [
    "Indicateur;Valeur;État",
    ...rows.map(row => [row.label, row.count === null ? "" : String(row.count), row.status]
      .map(value => '"' + value.replace(/"/g, '""') + '"').join(";")),
    "",
    '"Généré le";"' + new Date().toISOString() + '"',
    '"Environnement";"Supabase Staging"',
  ].join("\r\n");
  return new NextResponse("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="synora-parameters-report.csv"',
      "Cache-Control": "no-store",
    },
  });
}
