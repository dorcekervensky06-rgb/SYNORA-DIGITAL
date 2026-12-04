"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminUsersTable from "./AdminUsersTable";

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
  return <article className="admin-metric"><span>{label}</span><strong>{(value ?? 0).toLocaleString("fr-FR")}</strong><small>{detail}</small></article>;
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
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
          window.location.assign("/admin-509");
          return;
        }
        throw new Error(payload.error || "Impossible de charger le tableau de bord.");
      }
      setOverview(payload.overview);
      setUsers(payload.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadDashboard(); }, []);

  async function logout() {
    await fetch("/api/admin-gate", { method: "DELETE" });
    window.location.assign("/admin-509");
  }

  return (
    <main className="shell section-shell admin-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>CONSOLE D’ADMINISTRATION</small></span></Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button className="admin-action" onClick={() => void loadDashboard()} disabled={loading}>Actualiser</button>
          <button className="admin-action" onClick={() => void logout()}>Se déconnecter</button>
          <Link className="back-link" href="/">← Plateforme</Link>
        </div>
      </header>

      <section className="admin-hero">
        <div><p className="eyebrow">CENTRE DE CONTRÔLE SYNORA</p><h1>Administration<br/><em>générale.</em></h1><p className="intro">Suivez les comptes, le catalogue documentaire et l’activité de la plateforme.</p></div>
        <div className="admin-identity"><span className="admin-avatar">S</span><span><strong>Administrateur SYNORA</strong><small>Session indépendante</small></span></div>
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

      <AdminUsersTable users={users} onChanged={loadDashboard}/>
      <section className="admin-panel admin-notes">
        <div><p className="eyebrow">ÉTAT DES DONNÉES</p><h2>À propos des statistiques</h2></div>
        <p>Les chiffres proviennent de Supabase via l’API privée d’administration. Les sessions, recherches et documents analysés dépendent de l’enregistrement effectif de ces événements par les modules correspondants.</p>
        <p className="admin-muted">Authentification de la console : indépendante des comptes utilisateurs SYNORA.</p>
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Console d’administration</footer>
    </main>
  );
}
