"use client";

import { useState } from "react";

type Feedback = { id: string; subject: string; feedback_type: string; status: string; created_at: string; message?: string; admin_response?: string | null };
type Announcement = { id: string; title: string; status: string; created_at: string };

export default function AdminWorkspace({ feedback, announcements }: { feedback: Feedback[]; announcements: Announcement[] }) {
  const [items, setItems] = useState(feedback);
  const [posts, setPosts] = useState(announcements);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  async function act(payload: Record<string, unknown>) {
    setBusy(String(payload.id || payload.action));
    setNotice("");
    try {
      const response = await fetch("/api/admin/manage", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Opération impossible.");
      return result;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Opération impossible.");
      return null;
    } finally { setBusy(""); }
  }

  async function updateFeedback(item: Feedback, form: HTMLFormElement) {
    const data = new FormData(form);
    const result = await act({
      action: "feedback_update", id: item.id, status: String(data.get("status")),
      adminResponse: String(data.get("adminResponse") || ""),
    });
    if (result) {
      setItems(current => current.map(row => row.id === item.id
        ? { ...row, status: String(data.get("status")), admin_response: String(data.get("adminResponse") || "") || null } : row));
      setNotice("Suivi du retour mis à jour.");
    }
  }

  async function createAnnouncement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await act({ action: "announcement_create", title: draftTitle, content: draftBody });
    if (result?.announcement) {
      setPosts(current => [result.announcement, ...current]);
      setDraftTitle(""); setDraftBody(""); setNotice("Brouillon enregistré.");
    }
  }

  async function publish(id: string) {
    if (!window.confirm("Publier cette annonce et créer une notification pour chaque compte utilisateur ?")) return;
    const result = await act({ action: "announcement_publish", id });
    if (result?.success) {
      setPosts(current => current.map(post => post.id === id ? { ...post, status: "published" } : post));
      setNotice("Annonce publiée. Notifications créées : " + (result.notified ?? 0) + ".");
    }
  }

  return <section className="section">
    <div className="section-head"><div><p className="eyebrow">OUTILS ADMINISTRATIFS ACTIFS</p><h2>Support et communication</h2></div><span className="tag">Actions journalisées</span></div>
    {notice && <p className="notice" role="status">{notice}</p>}
    <h3>Traitement des retours</h3>
    {items.length === 0 ? <p className="muted">Aucun retour utilisateur à traiter.</p> : <div className="table-wrap"><table><thead><tr><th>Sujet</th><th>Type</th><th>Statut</th><th>Réponse administrative</th><th>Action</th></tr></thead><tbody>
      {items.map(item => <tr key={item.id}><td><strong>{item.subject}</strong><small>{item.message || ""}</small></td><td>{item.feedback_type}</td><td><form onSubmit={event => { event.preventDefault(); void updateFeedback(item, event.currentTarget); }}><select name="status" defaultValue={item.status}><option value="received">Reçu</option><option value="in_progress">En cours</option><option value="resolved">Résolu</option><option value="closed">Fermé</option></select><textarea name="adminResponse" defaultValue={item.admin_response || ""} placeholder="Réponse (facultative)" rows={2}/><button disabled={busy === item.id}>{busy === item.id ? "Enregistrement…" : "Enregistrer"}</button></form></td><td>{item.created_at.slice(0, 10)}</td><td>—</td></tr>)}
    </tbody></table></div>}
    <div className="section-head"><div><p className="eyebrow">ANNONCES</p><h3>Créer et diffuser une annonce</h3></div></div>
    <form onSubmit={createAnnouncement} className="admin-form">
      <label>Titre<input required minLength={3} maxLength={180} value={draftTitle} onChange={event => setDraftTitle(event.target.value)} /></label>
      <label>Contenu<textarea required minLength={10} maxLength={12000} rows={4} value={draftBody} onChange={event => setDraftBody(event.target.value)} /></label>
      <button disabled={!!busy}>{busy === "announcement_create" ? "Création…" : "Enregistrer comme brouillon"}</button>
    </form>
    <h3>Annonces existantes</h3>
    {posts.length === 0 ? <p className="muted">Aucune annonce créée.</p> : <div className="table-wrap"><table><thead><tr><th>Titre</th><th>Statut</th><th>Date</th><th>Action</th></tr></thead><tbody>{posts.map(post => <tr key={post.id}><td>{post.title}</td><td>{post.status === "published" ? "Publiée" : post.status === "archived" ? "Archivée" : "Brouillon"}</td><td>{post.created_at.slice(0, 10)}</td><td>{post.status === "draft" ? <button disabled={!!busy} onClick={() => void publish(post.id)}>Publier et notifier</button> : "—"}</td></tr>)}</tbody></table></div>}
  </section>;
}
