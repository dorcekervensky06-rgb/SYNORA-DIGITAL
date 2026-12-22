"use client";

import { useState } from "react";

type AdminUser = {
  user_id: string;
  display_name: string;
  email: string | null;
  role: "user" | "admin" | "owner";
  joined_at: string;
  last_seen_at: string | null;
};

function formatDate(value: string | null) {
  if (!value) return "Jamais enregistré";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function AdminUsersTable({ users, canManageRoles, onChanged }: {
  users: AdminUser[];
  canManageRoles: boolean;
  onChanged: () => Promise<void>;
}) {
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function changeRole(userId: string, role: "user" | "admin") {
    setBusyId(userId);
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Modification impossible.");
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="admin-panel">
      <div className="admin-section-heading">
        <div><p className="eyebrow">GESTION DES COMPTES</p><h2>Utilisateurs inscrits</h2></div>
        <span className="admin-count">{users.length} compte(s)</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {users.length === 0 ? <p className="admin-muted">Aucun compte enregistré pour le moment.</p> : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Utilisateur</th><th>Inscription</th><th>Dernière activité</th><th>Rôle</th>{canManageRoles && <th>Gestion</th>}</tr></thead>
            <tbody>
              {users.map(user => (
                <tr key={user.user_id}>
                  <td><strong>{user.display_name || "Nom non renseigné"}</strong><small>{user.email || "E-mail indisponible"}</small></td>
                  <td>{formatDate(user.joined_at)}</td>
                  <td>{formatDate(user.last_seen_at)}</td>
                  <td><span className={user.role === "owner" ? "admin-role admin-role-on" : "admin-role"}>{user.role === "owner" ? "Propriétaire" : user.role === "admin" ? "Administrateur" : "Utilisateur"}</span></td>
                  {canManageRoles && <td>
                    {user.role === "owner" ? <span className="admin-muted">Protégé</span> : (
                      <button className="admin-action" disabled={busyId === user.user_id} onClick={() => void changeRole(user.user_id, user.role === "admin" ? "user" : "admin")}>
                        {busyId === user.user_id ? "…" : user.role === "admin" ? "Révoquer admin" : "Nommer admin"}
                      </button>
                    )}
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!canManageRoles && <p className="admin-muted">Les nominations et révocations sont réservées au propriétaire.</p>}
    </section>
  );
}
