"use client";

import { useState } from "react";

export default function RoleManager({ userId, role, canManage }: { userId: string; role: string; canManage: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function changeRole(nextRole: "admin" | "user") {
    if (busy || !canManage || role === "owner" || !window.confirm(nextRole === "admin"
      ? "Nommer ce compte administrateur ?"
      : "Retirer le rôle administrateur de ce compte ?")) return;

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/users/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role: nextRole }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Modification impossible.");
      setMessage("Rôle mis à jour. Actualisez la page.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }

  if (!canManage) return <span className="muted">Lecture seule</span>;
  if (role === "owner") return <span className="muted">Propriétaire protégé</span>;

  return (
    <div className="role-manager">
      <button type="button" className="ghost" disabled={busy} onClick={() => changeRole(role === "admin" ? "user" : "admin")}>
        {busy ? "…" : role === "admin" ? "Retirer admin" : "Nommer admin"}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
