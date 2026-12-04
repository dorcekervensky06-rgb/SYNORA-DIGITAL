"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function Admin509EntryPage() {
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/admin-gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Accès refusé.");
      setAccepted(true);
      setKey("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#0b1020", color: "#f8fafc" }}>
      <section style={{ width: "100%", maxWidth: 430, padding: 30, border: "1px solid #334155", borderRadius: 18, background: "#111827" }}>
        <p style={{ color: "#c5a66a", letterSpacing: 2, fontSize: 12, fontWeight: 700 }}>SYNORA DIGITAL · ACCÈS PRIVÉ</p>
        <h1 style={{ fontSize: 30, margin: "12px 0" }}>Console administrateur</h1>
        {!accepted ? (
          <>
            <p style={{ color: "#cbd5e1", lineHeight: 1.6 }}>Saisissez votre clé d’accès privée pour ouvrir la porte sécurisée de l’administration.</p>
            <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 24 }}>
              <label htmlFor="admin-key">Clé d’accès</label>
              <input id="admin-key" type="password" autoComplete="current-password" required value={key} onChange={(event) => setKey(event.target.value)} style={{ width: "100%", padding: 13, borderRadius: 9, border: "1px solid #475569", background: "#0f172a", color: "white" }} />
              {error && <p role="alert" style={{ color: "#fca5a5", margin: 0 }}>{error}</p>}
              <button type="submit" disabled={loading} style={{ padding: 13, borderRadius: 9, border: 0, background: "#c5a66a", color: "#111827", fontWeight: 700, cursor: loading ? "wait" : "pointer" }}>{loading ? "Vérification…" : "Vérifier la clé"}</button>
            </form>
          </>
        ) : (
          <>
            <p role="status" style={{ color: "#86efac", lineHeight: 1.6 }}>Clé validée. Une connexion Supabase avec le compte ayant le rôle admin reste obligatoire pour protéger les données.</p>
            <Link href="/connexion?next=%2Fadmin" style={{ display: "block", textAlign: "center", padding: 13, borderRadius: 9, background: "#c5a66a", color: "#111827", fontWeight: 700, textDecoration: "none", marginTop: 20 }}>Continuer vers la connexion admin</Link>
          </>
        )}
        <p style={{ color: "#94a3b8", fontSize: 12, marginTop: 24 }}>La clé n’est jamais intégrée au code public. L’accès expire automatiquement après 30 minutes.</p>
      </section>
    </main>
  );
}
