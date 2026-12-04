"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password.length < 8) { setError("Le mot de passe doit contenir au moins 8 caractères."); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    setLoading(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      setMessage("Votre mot de passe a été modifié. Vous pouvez maintenant accéder à votre compte.");
      setPassword("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Le lien est invalide ou expiré. Demandez-en un nouveau.");
    } finally { setLoading(false); }
  }

  return (
    <main className="shell section-shell">
      <header className="topbar"><Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>ESPACE PERSONNEL</small></span></Link><Link className="back-link" href="/connexion">← Connexion</Link></header>
      <section className="catalog-panel" style={{ maxWidth: 520, margin: "48px auto" }}>
        <p className="eyebrow">SYNORA DIGITAL</p><h1>Nouveau mot de passe</h1>
        <p className="intro">Choisissez un mot de passe sécurisé d’au moins 8 caractères.</p>
        <form className="search" onSubmit={submit} style={{ display: "grid", gap: 14 }}>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Nouveau mot de passe" minLength={8} autoComplete="new-password" required />
          <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirmer le mot de passe" minLength={8} autoComplete="new-password" required />
          <button disabled={loading}>{loading ? "Enregistrement…" : "Enregistrer le mot de passe"}</button>
        </form>
        {message && <p role="status" className="intro">{message} <Link href="/connexion">Se connecter</Link></p>}
        {error && <p role="alert" className="error">{error}</p>}
      </section>
    </main>
  );
}
