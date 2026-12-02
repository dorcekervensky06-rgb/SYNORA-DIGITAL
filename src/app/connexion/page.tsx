"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ConnexionPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: `${window.location.origin}/auth/callback`
          }
        });
        if (error) throw error;
        if (data.session) window.location.assign("/");
        else setMessage("Compte créé. Vérifiez votre boîte e-mail pour confirmer votre adresse avant de vous connecter.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>ESPACE PERSONNEL</small></span></Link>
        <Link className="back-link" href="/">← Accueil</Link>
      </header>
      <section className="catalog-panel" style={{ maxWidth: 520, margin: "48px auto" }}>
        <p className="eyebrow">SYNORA DIGITAL</p>
        <h1>{mode === "login" ? "Connexion" : "Créer un compte"}</h1>
        <p className="intro">Accédez à votre espace personnel et à vos services SYNORA.</p>
        <div className="topics" style={{ margin: "24px 0" }}>
          <button type="button" onClick={() => { setMode("login"); setError(""); setMessage(""); }}>Se connecter</button>
          <button type="button" onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>Créer un compte</button>
        </div>
        <form className="search" onSubmit={submit} style={{ display: "grid", gap: 14 }}>
          {mode === "signup" && <input value={name} onChange={e => setName(e.target.value)} placeholder="Nom complet" required maxLength={80} />}
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Adresse e-mail" required autoComplete="email" />
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mot de passe (8 caractères minimum)" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          <button disabled={loading}>{loading ? "Veuillez patienter…" : mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
        </form>
        {message && <p role="status" className="intro">{message}</p>}
        {error && <p role="alert" className="error">{error}</p>}
        <p className="privacy-note">Vos identifiants sont gérés de manière sécurisée par Supabase. Ne partagez jamais votre mot de passe.</p>
      </section>
    </main>
  );
}
