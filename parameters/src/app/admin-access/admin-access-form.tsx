"use client";

import { useState } from "react";

export default function AdminAccessForm({ email }: { email: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/verify-access", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Vérification impossible.");
      window.location.assign("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="login-shell"><section className="login-card">
    <p className="eyebrow">SÉCURITÉ · DEUXIÈME VÉRIFICATION</p>
    <h1>SYNORA <em>Parameters</em></h1>
    <p>Session e-mail vérifiée : {email}</p>
    <p>Saisissez le code secret administrateur pour ouvrir le centre de contrôle.</p>
    <form onSubmit={submit}>
      <label htmlFor="admin-code">Code secret administrateur</label>
      <input id="admin-code" type="password" autoComplete="current-password" value={code}
        onChange={(event) => setCode(event.target.value)} required minLength={12} maxLength={256} />
      <button type="submit" disabled={busy || code.length < 12}>{busy ? "Vérification…" : "Vérifier et accéder"}</button>
    </form>
    {error && <p role="alert" className="notice error">{error}</p>}
    <p className="muted">Ce code est vérifié côté serveur et n’est jamais enregistré dans le navigateur.</p>
    <form action="/auth/signout" method="post"><button className="ghost" type="submit">Se déconnecter</button></form>
  </section></main>;
}
