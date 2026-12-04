import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminUsersTable from "./AdminUsersTable";
import AuthActions from "@/components/AuthActions";
import { hasAdminGateAccess } from "@/lib/admin-gate";

export const dynamic = "force-dynamic";

type Overview = {
  total_users: number;
  total_books: number;
  published_books: number;
  pending_books: number;
  active_sessions: number;
  logins_today: number;
  searches_today: number;
  documents_analyzed: number;
  total_articles: number;
};

type AdminUser = {
  user_id: string;
  display_name: string;
  email: string | null;
  role: "user" | "admin";
  joined_at: string;
  last_seen_at: string | null;
};

function Metric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <article className="admin-metric"><span>{label}</span><strong>{value.toLocaleString("fr-FR")}</strong><small>{detail}</small></article>;
}

export default async function AdminPage() {
  if (!(await hasAdminGateAccess())) redirect("/admin-509");

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/connexion?next=%2Fadmin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", authData.user.id)
    .single();

  if (profile?.role !== "admin") {
    return (
      <main className="shell section-shell">
        <header className="topbar"><Link className="brand" href="/">SYNORA <b>DIGITAL</b><small>ADMINISTRATION</small></Link><Link className="back-link" href="/">← Accueil</Link></header>
        <section className="admin-denied"><p className="eyebrow">ACCÈS PROTÉGÉ</p><h1>Espace réservé</h1><p>Ce tableau de bord est accessible uniquement aux comptes ayant le rôle administrateur.</p><Link className="admin-back" href="/">Retour à SYNORA Digital</Link></section>
      </main>
    );
  }

  const [overviewResult, usersResult] = await Promise.all([
    supabase.rpc("admin_dashboard_overview"),
    supabase.rpc("admin_user_directory")
  ]);

  const overview = (overviewResult.data?.[0] ?? null) as Overview | null;
  const users = (usersResult.data ?? []) as AdminUser[];
  const setupMissing = Boolean(overviewResult.error || usersResult.error);

  return (
    <main className="shell section-shell admin-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>CONSOLE D’ADMINISTRATION</small></span></Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}><AuthActions /><Link className="back-link" href="/">← Plateforme</Link></div>
      </header>

      <section className="admin-hero">
        <div><p className="eyebrow">CENTRE DE CONTRÔLE SYNORA</p><h1>Administration<br/><em>générale.</em></h1><p className="intro">Suivez les comptes, le catalogue documentaire et l’activité de la plateforme.</p></div>
        <div className="admin-identity"><span className="admin-avatar">{(profile.display_name || authData.user.email || "A").slice(0,1).toUpperCase()}</span><span><strong>{profile.display_name || "Administrateur"}</strong><small>{authData.user.email}</small></span></div>
      </section>

      {setupMissing && <div className="admin-warning"><strong>Configuration de la console incomplète.</strong><p>La migration SQL du tableau de bord doit être exécutée dans Supabase : <code>supabase/migrations/20261203_admin_dashboard.sql</code>. Les données ne sont pas simulées.</p></div>}

      <section className="admin-metrics" aria-label="Statistiques SYNORA">
        <Metric label="Utilisateurs" value={overview?.total_users ?? 0} detail="Comptes enregistrés"/>
        <Metric label="Livres et ressources" value={overview?.total_books ?? 0} detail="Toutes les notices du catalogue"/>
        <Metric label="Ressources publiées" value={overview?.published_books ?? 0} detail="Visibles dans la bibliothèque"/>
        <Metric label="En attente" value={overview?.pending_books ?? 0} detail="Non publiées"/>
        <Metric label="Sessions actives" value={overview?.active_sessions ?? 0} detail="Actives dans les 5 dernières minutes"/>
        <Metric label="Connexions aujourd’hui" value={overview?.logins_today ?? 0} detail="Sessions ouvertes aujourd’hui"/>
        <Metric label="Recherches aujourd’hui" value={overview?.searches_today ?? 0} detail="Événements enregistrés"/>
        <Metric label="Documents analysés" value={overview?.documents_analyzed ?? 0} detail="Documents traités"/>
        <Metric label="Articles scientifiques" value={overview?.total_articles ?? 0} detail="Dans le catalogue"/>
      </section>

      <AdminUsersTable users={users} currentUserId={authData.user.id}/>

      <section className="admin-panel admin-notes">
        <div><p className="eyebrow">ÉTAT DES DONNÉES</p><h2>À propos des statistiques</h2></div>
        <p>Les chiffres proviennent directement de Supabase. Les sessions, recherches et documents analysés dépendent de l’enregistrement effectif de ces événements par les modules correspondants ; une valeur nulle ne signifie pas nécessairement qu’aucune activité n’a eu lieu.</p>
        <p className="admin-muted">Administrateur connecté : {authData.user.email}</p>
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Console d’administration</footer>
    </main>
  );
}
