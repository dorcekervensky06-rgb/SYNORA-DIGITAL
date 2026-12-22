"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Feedback = {
  id: string;
  feedback_type: string;
  subject: string;
  message: string;
  status: "received" | "in_progress" | "resolved" | "closed";
  admin_response: string | null;
  created_at: string;
};

const labels: Record<Feedback["status"], string> = {
  received: "Reçue",
  in_progress: "En cours de traitement",
  resolved: "Traitée",
  closed: "Clôturée"
};

export default function FeedbackPage() {
  const [items, setItems] = useState<Feedback[]>([]);
  const [type, setType] = useState("suggestion");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadFeedback() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      window.location.assign("/connexion?next=/feedback");
      return;
    }
    const { data, error } = await supabase.from("user_feedback")
      .select("id,feedback_type,subject,message,status,admin_response,created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    setItems((data || []) as Feedback[]);
    setLoading(false);
  }

  useEffect(() => {
    loadFeedback().catch((err) => {
      setError(err instanceof Error ? err.message : "Impossible de charger vos retours.");
      setLoading(false);
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError("");
    setNotice("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        window.location.assign("/connexion?next=/feedback");
        return;
      }
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback_type: type, subject: subject.trim(), message: message.trim() })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "L’envoi a échoué.");
      setSubject("");
      setMessage("");
      setNotice(result.emailSent
        ? "Votre retour est enregistré et une notification a été envoyée à l’adresse de contact SYNORA."
        : "Votre retour est bien enregistré dans SYNORA, mais la notification par e-mail n’est pas encore configurée. Il reste consultable dans l’administration.");
      await loadFeedback();
    } catch (err) {
      setError(err instanceof Error ? err.message : "L’envoi a échoué. Réessayez.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>ESPACE COMMUNAUTAIRE</small></span></Link>
        <Link className="back-link" href="/">← Accueil</Link>
      </header>

      <section className="hero">
        <p className="eyebrow">VOTRE VOIX COMPTE</p>
        <h1>Feedback et<br/><em>assistance.</em></h1>
        <p className="intro">Partagez une suggestion, signalez un problème ou adressez une réclamation. Chaque retour est enregistré dans votre espace et peut être suivi.</p>
      </section>

      <section className="catalog-panel" style={{ maxWidth: 760, margin: "24px auto" }}>
        <h2>Envoyer un retour</h2>
        <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 18 }}>
          <label>Nature du retour
            <select value={type} onChange={e => setType(e.target.value)} style={{ display: "block", width: "100%", padding: 12, marginTop: 6 }}>
              <option value="suggestion">Suggestion d’amélioration</option>
              <option value="complaint">Réclamation</option>
              <option value="bug">Bug ou problème technique</option>
              <option value="content">Correction ou signalement de contenu</option>
              <option value="other">Autre demande</option>
            </select>
          </label>
          <label>Sujet
            <input value={subject} onChange={e => setSubject(e.target.value)} required minLength={3} maxLength={160} placeholder="Résumez votre demande" style={{ display: "block", width: "100%", padding: 12, marginTop: 6 }}/>
          </label>
          <label>Description
            <textarea value={message} onChange={e => setMessage(e.target.value)} required minLength={10} maxLength={5000} rows={6} placeholder="Expliquez votre retour avec le plus de détails possible…" style={{ display: "block", width: "100%", padding: 12, marginTop: 6, resize: "vertical" }}/>
          </label>
          <button type="submit" disabled={sending}>{sending ? "Envoi en cours…" : "Envoyer mon retour"}</button>
        </form>
        {notice && <p role="status" className="intro">{notice}</p>}
        {error && <p role="alert" className="error">{error}</p>}
        <p className="privacy-note">Ce service est réservé aux utilisateurs connectés. Vos retours restent accessibles dans votre espace personnel et aux administrateurs autorisés.</p>
      </section>

      <section className="catalog-panel" style={{ maxWidth: 760, margin: "24px auto" }}>
        <h2>Mes retours précédents</h2>
        {loading ? <p>Chargement…</p> : items.length === 0 ? <p className="intro">Vous n’avez encore envoyé aucun retour.</p> : (
          <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
            {items.map(item => (
              <article key={item.id} style={{ border: "1px solid var(--border, #ddd)", borderRadius: 12, padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <strong>{item.subject}</strong><span>{labels[item.status]}</span>
                </div>
                <p>{item.message}</p>
                <small>{new Date(item.created_at).toLocaleString("fr-FR")} · {item.feedback_type}</small>
                {item.admin_response && <p><b>Réponse de SYNORA :</b> {item.admin_response}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
