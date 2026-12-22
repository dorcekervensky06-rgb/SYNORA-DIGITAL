"use client";

import { useEffect, useState } from "react";

type Feedback = {
  id: string; user_id: string; feedback_type: string; subject: string; message: string;
  status: "received" | "in_progress" | "resolved" | "closed";
  admin_response: string | null; created_at: string; updated_at: string;
};
const statusLabels: Record<Feedback["status"], string> = {
  received: "Reçu", in_progress: "En cours", resolved: "Résolu", closed: "Fermé"
};
const typeLabels: Record<string, string> = {
  suggestion: "Suggestion", complaint: "Réclamation", bug: "Problème technique",
  content: "Correction de contenu", other: "Autre"
};

export default function AdminFeedback() {
  const [items, setItems] = useState<Feedback[]>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, Feedback["status"]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/feedback", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Chargement impossible.");
      setItems(payload.items || []);
      setResponses(Object.fromEntries((payload.items || []).map((item: Feedback) => [item.id, item.admin_response || ""])));
      setStatuses(Object.fromEntries((payload.items || []).map((item: Feedback) => [item.id, item.status])));
    } catch (err) { setError(err instanceof Error ? err.message : "Erreur inconnue."); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  async function save(item: Feedback) {
    setSaving(item.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/feedback", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status: statuses[item.id] || item.status, admin_response: responses[item.id] || "" })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Mise à jour impossible.");
      setItems(current => current.map(entry => entry.id === item.id ? payload.item : entry));
      setNotice(payload.notificationSent ? "Réponse enregistrée et notification envoyée à l’utilisateur." : payload.notificationWarning || "Réponse et statut enregistrés.");
    } catch (err) { setError(err instanceof Error ? err.message : "Erreur inconnue."); }
    finally { setSaving(""); }
  }

  return <section className="admin-panel admin-feedback-panel">
    <div className="admin-section-heading"><div><p className="eyebrow">CENTRE DE FEEDBACK</p><h2>Messages des utilisateurs</h2></div><button className="admin-action" onClick={() => void load()} disabled={loading}>Actualiser</button></div>
    {error && <p className="admin-warning" role="alert">{error}</p>}
    {notice && <p className="admin-success" role="status">{notice}</p>}
    {loading ? <p className="admin-muted">Chargement des retours…</p> : items.length === 0 ? <p className="admin-muted">Aucun retour reçu pour le moment.</p> :
      <div className="admin-feedback-list">{items.map(item => <article className="admin-feedback-item" key={item.id}>
        <div className="admin-feedback-meta"><span className="admin-count">{typeLabels[item.feedback_type] || item.feedback_type}</span><span className="admin-muted">{new Date(item.created_at).toLocaleString("fr-FR")}</span></div>
        <h3>{item.subject}</h3><p className="admin-feedback-message">{item.message}</p>
        <p className="admin-muted">Identifiant utilisateur : <code>{item.user_id}</code></p>
        <label className="admin-feedback-label">Statut<select value={statuses[item.id] || item.status} onChange={event => setStatuses(current => ({ ...current, [item.id]: event.target.value as Feedback["status"] }))}>{Object.entries(statusLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="admin-feedback-label">Réponse à l’utilisateur<textarea rows={3} maxLength={5000} value={responses[item.id] ?? ""} onChange={event => setResponses(current => ({ ...current, [item.id]: event.target.value }))} placeholder="Rédigez une réponse claire et utile…"/></label>
        <button className="admin-action admin-feedback-save" onClick={() => void save(item)} disabled={saving === item.id}>{saving === item.id ? "Enregistrement…" : "Enregistrer la réponse"}</button>
      </article>)}</div>}
  </section>;
}
