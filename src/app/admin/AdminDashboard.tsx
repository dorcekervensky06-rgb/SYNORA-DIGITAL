"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import AdminUsersTable from "./AdminUsersTable";
import { LibraryLogo } from "@/components/Logos";
import HomepageNoticeEditor from "./HomepageNoticeEditor";

type Overview = {
  total_users: number; total_books: number; published_books: number; pending_books: number;
  active_sessions: number; logins_today: number; searches_today: number;
  documents_analyzed: number; total_articles: number;
};
type AdminUser = {
  user_id: string; display_name: string; email: string | null;
  role: "user" | "admin" | "owner"; joined_at: string; last_seen_at: string | null;
};
type AuditLog = {
  id: number; actor_user_id: string | null; target_user_id: string | null;
  action: "owner_bootstrapped" | "admin_appointed" | "admin_revoked";
  previous_role: string | null; new_role: string | null; created_at: string;
};
type ActivityEvent = { id: number; user_id: string | null; module: string; event_type: string; metadata: Record<string, unknown> | null; created_at: string };
type CurrentUser = { email: string | undefined; displayName: string; role: "owner" | "admin" };
type CommunitySummary = { feedbackReceived: number; feedbackInProgress: number; publishedAnnouncements: number };

const platformModules = [
  { title: "SYNORA Bibliothèque", description: "Catalogue documentaire et ressources.", href: "/bibliotheque", status: "Accès au module" },
  { title: "SYNORA Héritage", description: "Œuvres haïtiennes, travaux scientifiques et textes juridiques.", href: "/eritaj-litere", status: "Accès au module" },
  { title: "SYNORA AI", description: "Assistant intelligent et espace de conversation.", href: "/ai", status: "Accès au module" },
  { title: "SYNORA TCHALA UEH", description: "Archives des anciens examens de l’UEH.", href: "/tchala-ueh", status: "Accès au module" },
  { title: "SYNORA Baccalauréat", description: "Archives des examens du baccalauréat.", href: "/baccalaureat", status: "Accès au module" },
  { title: "Réseaux sociaux", description: "Modifier les liens Facebook, Instagram, TikTok et LinkedIn affichés au public.", href: "/admin/reseaux-sociaux", status: "Paramètres publics" }
];

function Metric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <article className="admin-metric"><span>{label}</span><strong>{(value ?? 0).toLocaleString("fr-FR")}</strong><small>{detail}</small></article>;
}
function auditLabel(action: AuditLog["action"]) {
  if (action === "owner_bootstrapped") return "Propriétaire initial désigné";
  if (action === "admin_appointed") return "Administrateur nommé";
  return "Administrateur révoqué";
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [community, setCommunity] = useState<CommunitySummary>({ feedbackReceived: 0, feedbackInProgress: 0, publishedAnnouncements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/dashboard", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          window.location.assign("/connexion?next=/admin2027");
          return;
        }
        throw new Error(payload.error || "Impossible de charger le tableau de bord.");
      }
      setCurrentUser(payload.currentUser);
      setOverview(payload.overview);
      setUsers(payload.users || []);
      setAuditLogs(payload.auditLogs || []);
      setActivityEvents(payload.activityEvents || []);
      setCommunity(payload.community || { feedbackReceived: 0, feedbackInProgress: 0, publishedAnnouncements: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadDashboard(); }, []);

  async function logout() {
    await createClient().auth.signOut();
    window.location.assign("/connexion");
  }

  return (
    <main className="shell section-shell admin-shell">
      <header className="topbar">
        <Link className="brand" href="/"><LibraryLogo size={36}/><span>SYNORA <b>DIGITAL</b><small>CENTRAL ADMIN · 2027</small></span></Link>
        <div className="admin-toolbar">
          <Link className="admin-action" href="/admin/feedback">Feedback</Link>
          <Link className="admin-action" href="/admin/annonces">Annonces</Link>
          <button className="admin-action" onClick={() => void loadDashboard()} disabled={loading}>Actualiser</button>
          <button className="admin-action" onClick={() => void logout()}>Déconnexion</button>
          <Link className="back-link" href="/">Plateforme</Link>
        </div>
      </header>

      <section className="admin-hero">
        <div><p className="eyebrow">CENTRE DE CONTRÔLE SYNORA</p><h1>Central Admin<br/><em>2027.</em></h1><p className="intro">Un point d’entrée sécurisé pour superviser les comptes, les activités et les espaces de SYNORA Digital.</p></div>
        <div className="admin-identity"><span className="admin-avatar">{currentUser?.role === "owner" ? "P" : "A"}</span><span><strong>{currentUser?.displayName || "Compte administrateur"}</strong><small>{currentUser?.role === "owner" ? "Propriétaire" : "Administrateur"} · {currentUser?.email || ""}</small></span></div>
      </section>

      <nav className="admin-nav" aria-label="Navigation du centre de contrôle">
        <a href="#overview">Vue générale</a><a href="#modules">Modules</a><a href="#users">Utilisateurs et rôles</a><a href="#activity">Consultations</a><a href="#communication">Communication</a><a href="#audit">Journal de sécurité</a>
      </nav>

      {error && <div className="admin-warning" role="alert"><strong>Erreur de chargement.</strong><p>{error}</p></div>}
      {loading && <p className="admin-muted">Chargement des données administratives…</p>}

      <section id="overview" className="admin-section-block">
        <div className="admin-section-heading"><div><p className="eyebrow">SUPERVISION</p><h2>Vue générale</h2></div><span className="admin-count">{loading ? "Synchronisation…" : error ? "Données indisponibles" : "Données Supabase"}</span></div>
        <div className="admin-metrics" aria-label="Statistiques SYNORA">
          <Metric label="Utilisateurs" value={overview?.total_users ?? 0} detail="Comptes enregistrés"/>
          <Metric label="Ressources" value={overview?.total_books ?? 0} detail="Notices du catalogue livres"/>
          <Metric label="Publiées" value={overview?.published_books ?? 0} detail="Ressources visibles"/>
          <Metric label="En attente" value={overview?.pending_books ?? 0} detail="Ressources non publiées"/>
          <Metric label="Sessions actives" value={overview?.active_sessions ?? 0} detail="Actives dans les 5 dernières minutes"/>
          <Metric label="Connexions aujourd’hui" value={overview?.logins_today ?? 0} detail="Sessions ouvertes aujourd’hui"/>
          <Metric label="Recherches aujourd’hui" value={overview?.searches_today ?? 0} detail="Événements enregistrés"/>
          <Metric label="Documents analysés" value={overview?.documents_analyzed ?? 0} detail="Documents traités"/>
          <Metric label="Articles scientifiques" value={overview?.total_articles ?? 0} detail="Dans le catalogue livres"/>
        </div>
      </section>

      <section id="modules" className="admin-panel">
        <div className="admin-section-heading"><div><p className="eyebrow">ESPACES DE LA PLATEFORME</p><h2>Modules SYNORA</h2></div><span className="admin-count">5 espaces</span></div>
        <div className="admin-module-grid">
          {platformModules.map(module => <article className="admin-module-card" key={module.href}>
            <div><h3>{module.title}</h3><p>{module.description}</p></div>
            <Link href={module.href}>Ouvrir le module ↗</Link>
            <small>{module.status} · Les outils de gestion éditoriale dédiés restent à raccorder.</small>
          </article>)}
        </div>
      </section>

      <section id="users">
        <section className="admin-panel">
        <div className="admin-section-heading">
          <div><p className="eyebrow">PILOTAGE DE LA COMMUNAUTÉ</p><h2>Feedback et communication</h2></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="admin-action" href="/admin/feedback">Voir les feedbacks</Link>
            <Link className="admin-action" href="/admin/annonces">Créer une notification</Link>
          </div>
        </div>
        <section className="admin-metrics" aria-label="Indicateurs de la communauté">
          <Metric label="Nouveaux feedbacks" value={community.feedbackReceived} detail="À examiner" />
          <Metric label="Feedbacks en cours" value={community.feedbackInProgress} detail="En traitement" />
          <Metric label="Annonces publiées" value={community.publishedAnnouncements} detail="Communications actives" />
        </section>
      </section>

      <AdminUsersTable users={users} canManageRoles={currentUser?.role === "owner"} onChanged={loadDashboard}/>
      </section>


      <section id="activity" className="admin-panel">
        <div className="admin-section-heading"><div><p className="eyebrow">ANALYSE DES CONSULTATIONS</p><h2>Activité détaillée des utilisateurs</h2></div><span className="admin-count">{activityEvents.length} événement(s)</span></div>
        <p className="admin-muted">Historique des pages consultées par les utilisateurs connectés, avec leur identité, le module et l’appareil utilisé. Les données antérieures à l’activation du suivi ne sont pas reconstituables.</p>
        {activityEvents.length === 0 ? <p className="admin-muted">Aucune consultation enregistrée pour le moment.</p> : (
          <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th>Utilisateur</th><th>E-mail</th><th>Action</th><th>Module</th><th>Page consultée</th><th>Appareil</th><th>Date</th></tr></thead>
            <tbody>{activityEvents.map(event => {
              const user = users.find(item => item.user_id === event.user_id);
              const path = typeof event.metadata?.path === "string" ? event.metadata.path : "—";
              const device = typeof event.metadata?.device === "string" ? event.metadata.device : "—";
              const module = typeof event.metadata?.module_label === "string" ? event.metadata.module_label : event.module;
              return <tr key={event.id}><td><strong>{user?.display_name || "Compte utilisateur"}</strong></td><td><small>{user?.email || "E-mail indisponible"}</small></td><td>{event.event_type === "page_view" ? "Consultation" : event.event_type === "login" ? "Connexion" : event.event_type}</td><td>{module}</td><td><code>{path}</code></td><td>{device}</td><td>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.created_at))}</td></tr>;
            })}</tbody>
          </table></div>
        )}
      </section>

      <HomepageNoticeEditor />

      <section id="communication" className="admin-panel">
        <div className="admin-section-heading"><div><p className="eyebrow">RELATION UTILISATEURS</p><h2>Communication et assistance</h2></div></div>
        <div className="admin-module-grid admin-quick-grid">
          <article className="admin-module-card"><div><h3>Feedback et réclamations</h3><p>Consulter les retours transmis par les utilisateurs et suivre leur traitement.</p></div><Link href="/admin/feedback">Ouvrir la gestion ↗</Link></article>
          <article className="admin-module-card"><div><h3>Annonces et notifications</h3><p>Accéder aux outils existants de communication avec la communauté.</p></div><Link href="/admin/annonces">Ouvrir la gestion ↗</Link></article>
        </div>
      </section>

      <section id="audit" className="admin-panel">
        <div className="admin-section-heading"><div><p className="eyebrow">TRAÇABILITÉ</p><h2>Journal des actions administratives</h2></div><span className="admin-count">{auditLogs.length} entrée(s)</span></div>
        {auditLogs.length === 0 ? <p className="admin-muted">Aucune action administrative enregistrée.</p> : (
          <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th>Action</th><th>Effectuée par</th><th>Compte concerné</th><th>Rôle précédent</th><th>Nouveau rôle</th><th>Date</th></tr></thead>
            <tbody>{auditLogs.map(log => <tr key={log.id}><td>{auditLabel(log.action)}</td><td><small>{log.actor_user_id || "Compte supprimé"}</small></td><td><small>{log.target_user_id || "Compte supprimé"}</small></td><td>{log.previous_role || "—"}</td><td>{log.new_role || "—"}</td><td>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(log.created_at))}</td></tr>)}</tbody>
          </table></div>
        )}
        <p className="admin-muted">Journal en lecture seule. Les entrées ne peuvent pas être modifiées ou supprimées depuis cette interface.</p>
      </section>

      <section className="admin-panel admin-notes">
        <div><p className="eyebrow">SÉCURITÉ ET PÉRIMÈTRE</p><h2>Contrôles actifs et éléments à finaliser</h2></div>
        <p>Les accès à ce centre et aux API administratives sont vérifiés côté serveur avec Supabase Auth et les rôles enregistrés dans <code>profiles</code>. La gestion des rôles est réservée au propriétaire. Les modules ci-dessus sont des liens de consultation : leurs fonctions de gestion des contenus, les paramètres système, les sauvegardes et les rapports détaillés doivent être raccordés et testés séparément avant toute activation.</p>
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Central Admin 2027</footer>
    </main>
  );
}
