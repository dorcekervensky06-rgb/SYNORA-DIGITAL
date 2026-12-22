"use client";
import { useState } from "react";

export default function LoginForm({ errorCode }: { errorCode?: string }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Accès refusé.");
      window.location.assign("/dashboard");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Connexion impossible.");
    } finally { setBusy(false); }
  }
  const errors: Record<string, string> = {
    not_authorized: "Code non autorisé ou droits administrateur indisponibles.",
    configuration: "Configuration serveur incomplète.",
  };
  return <main className="login-wrap"><section className="login-card">
    <div className="brand-mark">S<span>/</span></div>
    <p className="eyebrow">CONTRÔLE CENTRAL · ACCÈS PRIVÉ</p>
    <h1>SYNORA <em>Parameters</em></h1>
    <p className="muted">Centre de contrôle indépendant connecté aux services SYNORA Digital.</p>
    {errorCode && <p className="notice error">{errors[errorCode] || "Erreur de connexion."}</p>}
    <form onSubmit={submit}>
      <label htmlFor="admin-code">Code secret administrateur</label>
      <input id="admin-code" type="password" autoComplete="current-password" required minLength={12} maxLength={256}
        value={code} onChange={event => setCode(event.target.value)} autoFocus />
      <button type="submit" disabled={busy || code.length < 12}>{busy ? "Vérification…" : "Accéder au centre de contrôle"}</button>
    </form>
    {message && <p role="alert" className="notice error">{message}</p>}
    <small>Accès protégé. Le code est vérifié exclusivement côté serveur et n’est jamais stocké dans le navigateur.</small>
  </section></main>;
}
