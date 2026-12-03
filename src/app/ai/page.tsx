"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AILogo } from "@/components/Logos";

type Message = { role: "user" | "assistant"; content: string };
type Conversation = { id: string; title: string; messages: { role: "user" | "assistant"; content: string }[] };
type UserDocument = { id: string; title: string; file_name: string; processing_status: string };
type Reference = { title: string; authors: string[]; url: string; source: string };

const starters = [
  "Explique-moi un concept de sociologie",
  "Aide-moi à structurer un travail de recherche",
  "Résume un texte que je vais partager",
  "Propose un plan de dissertation"
];

export default function AIPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [documentId, setDocumentId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [references, setReferences] = useState<Reference[]>([]);
  const [notice, setNotice] = useState("");

  async function refreshWorkspace() {
    const [historyResponse, docsResponse] = await Promise.all([
      fetch("/api/conversations"), fetch("/api/documents")
    ]);
    if (historyResponse.ok) {
      const data = await historyResponse.json();
      setHistory(data.conversations ?? []);
    }
    if (docsResponse.ok) {
      const data = await docsResponse.json();
      setDocuments(data.documents ?? []);
    }
  }

  useEffect(() => { void refreshWorkspace(); }, []);

  async function send(event?: React.FormEvent, text = prompt) {
    event?.preventDefault();
    const question = text.trim();
    if (!question || loading) return;
    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next);
    setPrompt("");
    setLoading(true);
    setError("");
    setReferences([]);
    setNotice("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, conversationId, documentId: documentId || null })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erreur de l’assistant.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
      if (data.conversationId) setConversationId(data.conversationId);
      setReferences(data.references ?? []);
      await refreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
      setMessages(messages);
    } finally {
      setLoading(false);
    }
  }

  async function uploadPdf(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/documents", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Importation impossible.");
      await refreshWorkspace();
      setDocumentId(data.document.id);
      setNotice(`PDF importé et analysable (${data.extractedCharacters.toLocaleString("fr-FR")} caractères extraits).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Importation impossible.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function openConversation(item: Conversation) {
    setConversationId(item.id);
    setMessages((item.messages ?? []).map(message => ({ role: message.role, content: message.content })));
    setReferences([]);
    setError("");
  }

  function newConversation() {
    setConversationId(null);
    setMessages([]);
    setReferences([]);
    setError("");
    setNotice("");
  }

  async function deleteConversation(id: string) {
    const response = await fetch("/api/conversations", {
      method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id })
    });
    if (!response.ok) {
      setError("Impossible de supprimer cette conversation.");
      return;
    }
    if (conversationId === id) newConversation();
    await refreshWorkspace();
  }

  return (
    <main className="shell section-shell ai-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark"><AILogo size={38} /></span><span>SYNORA <b>DIGITAL</b><small>ESPACE INTELLIGENCE ARTIFICIELLE</small></span></Link>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Link className="back-link" href="/connexion">Mon compte</Link>
          <Link className="back-link" href="/">← Accueil</Link>
        </div>
      </header>

      <section className="ai-heading">
        <AILogo size={78} />
        <div><p className="eyebrow">SYNORA · ASSISTANT INTELLIGENT</p><h1>Votre espace de <em>réflexion.</em></h1><p className="intro">Posez vos questions, approfondissez vos idées et avancez dans vos recherches.</p></div>
      </section>

      <div className="ai-workspace" style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) minmax(0, 1fr)", gap: 20, alignItems: "start" }}>
        <aside className="catalog-panel">
          <button type="button" onClick={newConversation} style={{ width: "100%" }}>+ Nouvelle conversation</button>
          <h2 style={{ marginTop: 22 }}>Historique</h2>
          {history.length === 0 ? <p className="privacy-note">Connectez-vous pour conserver et retrouver vos conversations.</p> : history.map(item => (
            <div key={item.id} style={{ display: "flex", gap: 6, alignItems: "center", margin: "8px 0" }}>
              <button type="button" onClick={() => openConversation(item)} style={{ flex: 1, textAlign: "left" }}>{item.title}</button>
              <button type="button" aria-label="Supprimer la conversation" onClick={() => deleteConversation(item.id)}>×</button>
            </div>
          ))}
          <div style={{ borderTop: "1px solid var(--border, #ddd)", marginTop: 20, paddingTop: 16 }}>
            <h2>Mes documents PDF</h2>
            <label htmlFor="synora-pdf" className="privacy-note">Importer un PDF (6 Mo maximum)</label>
            <input id="synora-pdf" type="file" accept="application/pdf,.pdf" onChange={uploadPdf} disabled={uploading} />
            {uploading && <p className="typing">Importation et extraction du texte…</p>}
            <select aria-label="Document à analyser" value={documentId} onChange={event => setDocumentId(event.target.value)} style={{ width: "100%", marginTop: 12 }}>
              <option value="">Aucun document sélectionné</option>
              {documents.map(document => <option key={document.id} value={document.id}>{document.title}</option>)}
            </select>
            {documentId && <p className="privacy-note">Les questions envoyées seront analysées à partir du PDF sélectionné.</p>}
          </div>
        </aside>

        <section className="chat-panel">
          <div className="chat-top"><span className="online-dot" /> SYNORA AI <small>Assistant de recherche et d’apprentissage</small></div>
          <div className="chat" aria-live="polite">
            {messages.length === 0 ? <div className="chat-welcome"><AILogo size={64} /><h2>Que souhaitez-vous comprendre aujourd’hui ?</h2><p>Choisissez une suggestion ou écrivez votre propre question.</p><div className="starter-grid">{starters.map(s => <button type="button" key={s} onClick={() => send(undefined, s)}>{s} ↗</button>)}</div></div> :
              messages.map((message, index) => <article className={`message ${message.role}`} key={index}><b>{message.role === "user" ? "Vous" : "SYNORA AI"}</b><p style={{ whiteSpace: "pre-wrap" }}>{message.content}</p></article>)}
            {loading && <p className="typing">SYNORA AI rédige une réponse…</p>}
          </div>
          {references.length > 0 && <div className="catalog-panel"><b>Ressources repérées dans le catalogue SYNORA</b>{references.map((reference, index) => <p key={index}><a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.title}</a><br /><small>{reference.authors.join(", ")} · {reference.source}</small></p>)}</div>}
          {error && <p role="alert" className="error">{error}</p>}
          {notice && <p role="status" className="privacy-note">{notice}</p>}
          <form className="chat-form" onSubmit={send}><input value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Écrivez votre question ici…" aria-label="Votre question" /><button disabled={loading || !prompt.trim()}>Envoyer ↗</button></form>
          <p className="privacy-note">{conversationId ? "Conversation enregistrée dans votre espace SYNORA." : "Connectez-vous pour enregistrer vos conversations."} Vérifiez les informations importantes à l’aide de sources fiables.</p>
        </section>
      </div>
    </main>
  );
}
