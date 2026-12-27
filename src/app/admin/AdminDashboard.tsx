"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import AdminUsersTable from "./AdminUsersTable";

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
type ActivityEvent = {
  id: number; user_id: string | null; session_id: string | null; module: string;
  event_type: string; metadata: Record<string, unknown> | null; created_at: string;
};
type CurrentUser = { email: string | undefined; displayName: string; role: "owner" | "admin" };

function Metric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <article className="admin-metric"><span>{label}</span><strong>{(value ?? 0).toLocaleString("fr-FR")}</strong><small>{detail}</small></article>;
}
function formatDate(value: string | null) {
  if (!value) return "Non disponible";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
function auditLabel(action: AuditLog["action"]) {
  if (action === "owner_bootstrapped") return "Propriétaire initial désigné";
  if (action === "admin_appointed") return "Administrateur nommé";
  return "Administrateur révoqué";
}
function moduleLabel(module: string, metadata: Record<string, unknown> | null) {
  if (typeof metadata?.module_label === "string") return metadata.module_label;
  if (module === "library") return "Bibliothèque";
  if (module === "ai") return "SYNORA AI";
  if (module === "account") return "Compte utilisateur";
  return "Plateforme";
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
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
          window.location.assign("/connexion?next=/admin");
          return;
        }
        throw new Error(payload.error || "Impossible de charger le tableau de bord.");
      }
      setCurrentUser(payload.currentUser);
      setOverview(payload.overview);
      setUsers(payload.users || []);
      setAuditLogs(payload.auditLogs || []);
      setActivityEvents(payload.activityEvents || []);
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

  const usersById = new Map(users.map(user => [user.user_id, user]));

  return (
    <main className="shell section-shell admin-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>CONSOLE D’ADMINISTRATION</small></span></Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Link className="admin-action" href="/admin/feedback">Feedback et réclamations</Link>
          <Link className="admin-action" href="/admin/annonces">Annonces et notifications</Link>
          <button className="admin-action" onClick={() => void loadDashboard()} disabled={loading}>Actualiser</button>
          <button className="admin-action" onClick={() => void logout()}>Se déconnecter</button>
          <Link className="back-link" href="/">← Plateforme</Link>
        </div>
      </header>

      <section className="admin-hero">
        <div><p className="eyebrow">CENTRE DE CONTRÔLE SYNORA</p><h1>Administration<br/><em>générale.</em></h1><p className="intro">Suivez les comptes, le catalogue documentaire et l’activité de la plateforme.</p></div>
        <div className="admin-identity"><span className="admin-avatar">{currentUser?.role === "owner" ? "P" : "A"}</span><span><strong>{currentUser?.displayName || "Compte administrateur"}</strong><small>{currentUser?.role === "owner" ? "Propriétaire" : "Administrateur"} · {currentUser?.email || ""}</small></span></div>
      </section>

      {error && <div className="admin-warning" role="alert"><strong>Erreur de chargement.</strong><p>{error}</p></div>}
      {loading && <p className="admin-muted">Chargement des données administratives…</p>}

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

      <AdminUsersTable users={users} canManageRoles={currentUser?.role === "owner"} onChanged={loadDashboard}/>

      <section className="admin-panel">
        <div className="admin-section-heading">
          <div><p className="eyebrow">ANALYSE DES CONSULTATIONS</p><h2>Activité détaillée des utilisateurs</h2></div>
          <span className="admin-count">{activityEvents.length} événement(s)</span>
        </div>
        <p className="admin-muted">Les consultations enregistrées après activation du suivi apparaissent ici. Chaque ligne indique le compte, le module et la page consultée.</p>
        {activityEvents.length === 0 ? <p className="admin-muted">Aucune consultation enregistrée pour le moment.</p> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Utilisateur</th><th>E-mail</th><th>Action</th><th>Module</th><th>Page consultée</th><th>Appareil</th><th>Date</th></tr></thead>
              <tbody>{activityEvents.map(event => {
                const user = event.user_id ? usersById.get(event.user_id) : undefined;
                const path = typeof event.metadata?.path === "string" ? event.metadata.path : "—";
                const device = typeof event.metadata?.device === "string" ? event.metadata.device : "—";
                return <tr key={event.id}>
                  <td><strong>{user?.display_name || "Compte utilisateur"}</strong></td>
                  <td><small>{user?.email || "E-mail indisponible"}</small></td>
                  <td>{event.event_type === "page_view" ? "Consultation" : event.event_type === "login" ? "Connexion" : event.event_type}</td>
                  <td>{moduleLabel(event.module, event.metadata)}</td>
                  <td><code>{path}</code></td>
                  <td>{device}</td>
                  <td>{formatDate(event.created_at)}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-panel">
        <div className="admin-section-heading"><div><p className="eyebrow">TRAÇABILITÉ</p><h2>Journal des actions administratives</h2></div><span className="admin-count">{auditLogs.length} entrée(s)</span></div>
        {auditLogs.length === 0 ? <p className="admin-muted">Aucune action administrative enregistrée.</p> : (
          <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th>Action</th><th>Effectuée par</th><th>Compte concerné</th><th>Rôle précédent</th><th>Nouveau rôle</th><th>Date</th></tr></thead>
            <tbody>{auditLogs.map(log => <tr key={log.id}>
              <td>{auditLabel(log.action)}</td>
              <td><small>{log.actor_user_id || "Compte supprimé"}</small></td>
              <td><small>{log.target_user_id || "Compte supprimé"}</small></td>
              <td>{log.previous_role || "—"}</td><td>{log.new_role || "—"}</td>
              <td>{formatDate(log.created_at)}</td>
            </tr>)}</tbody>
          </table></div>
        )}
        <p className="admin-muted">Journal en lecture seule : les administrateurs peuvent le consulter, mais personne ne peut modifier ni supprimer les entrées depuis la plateforme.</p>
      </section>

      <section className="admin-panel admin-notes">
        <div><p className="eyebrow">ÉTAT DES DONNÉES</p><h2>À propos des statistiques</h2></div>
        <p>Les données proviennent de Supabase Staging via l’API privée d’administration. Les consultations sont enregistrées lorsqu’un utilisateur connecté navigue sur la plateforme. Les pages visitées avant l’activation du suivi ne peuvent pas être reconstituées.</p>
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Console d’administration</footer>
    </main>
  );
}
