"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AILogo } from "@/components/Logos";

type Message = { role: "user" | "assistant"; content: string };
type Conversation = { id: string; title: string; updated_at: string };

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
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const response = await fetch("/api/ai", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      setConversations(data.conversations ?? []);
    } catch {
      // The assistant remains usable if history is unavailable.
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function openConversation(id: string) {
    if (loading) return;
    setHistoryLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/ai?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de charger cette conversation.");
      setConversationId(data.conversation.id);
      setMessages((data.messages ?? [])
        .filter((message: { role: string }) => message.role === "user" || message.role === "assistant")
        .map((message: Message) => ({ role: message.role, content: message.content })));
      setHistoryOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de chargement.");
    } finally {
      setHistoryLoading(false);
    }
  }

  async function send(event?: React.FormEvent, text = prompt) {
    event?.preventDefault();
    const question = text.trim();
    if (!question || loading) return;

    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next);
    setPrompt("");
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, conversationId })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erreur de l’assistant.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
      if (data.conversationId) setConversationId(data.conversationId);
      if (data.conversationId) void loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
      setMessages(messages);
    } finally {
      setLoading(false);
    }
  }

  function newConversation() {
    setMessages([]);
    setConversationId(null);
    setPrompt("");
    setError("");
    setHistoryOpen(false);
  }

  return (
    <main className="shell section-shell ai-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><AILogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>ESPACE INTELLIGENCE ARTIFICIELLE</small></span>
        </Link>
        <div className="ai-header-links">
          <Link className="back-link" href="/connexion">Mon compte</Link>
          <Link className="back-link" href="/">← Accueil</Link>
        </div>
      </header>

      <section className="ai-heading">
        <AILogo size={78} />
        <div>
          <p className="eyebrow">SYNORA · ASSISTANT INTELLIGENT</p>
          <h1>Votre espace de <em>réflexion.</em></h1>
          <p className="intro">Posez vos questions, approfondissez vos idées et avancez dans vos recherches.</p>
        </div>
      </section>

      <section className="chat-panel">
        <div className="chat-top">
          <span className="online-dot" /> SYNORA AI
          <small>Assistant de recherche et d’apprentissage</small>
        </div>

        <div className="chat-toolbar">
          <button type="button" onClick={newConversation}>＋ Nouvelle conversation</button>
          <button type="button" onClick={() => setHistoryOpen(!historyOpen)} aria-expanded={historyOpen}>
            {historyOpen ? "Masquer l’historique" : "Historique"}
          </button>
        </div>

        {historyOpen && (
          <div className="conversation-history">
            <div className="history-heading">
              <b>Vos conversations</b>
              <span>{historyLoading ? "Chargement…" : `${conversations.length} conversation(s)`}</span>
            </div>
            {conversations.length === 0
              ? <p className="history-empty">Connectez-vous pour enregistrer et retrouver vos échanges.</p>
              : conversations.map((conversation) => (
                <button
                  type="button"
                  className={conversation.id === conversationId ? "history-item selected" : "history-item"}
                  key={conversation.id}
                  onClick={() => openConversation(conversation.id)}
                  disabled={historyLoading}
                >
                  <span>{conversation.title}</span>
                  <small>{new Date(conversation.updated_at).toLocaleDateString("fr-FR")}</small>
                </button>
              ))}
          </div>
        )}

        <div className="chat" aria-live="polite">
          {messages.length === 0 ? (
            <div className="chat-welcome">
              <AILogo size={64} />
              <h2>Que souhaitez-vous comprendre aujourd’hui ?</h2>
              <p>Choisissez une suggestion ou écrivez votre propre question.</p>
              <div className="starter-grid">
                {starters.map((starter) => (
                  <button type="button" key={starter} onClick={() => send(undefined, starter)}>{starter} ↗</button>
                ))}
              </div>
            </div>
          ) : messages.map((message, index) => (
            <article className={`message ${message.role}`} key={index}>
              <b>{message.role === "user" ? "Vous" : "SYNORA AI"}</b>
              <p>{message.content}</p>
            </article>
          ))}
          {loading && <p className="typing">SYNORA AI rédige une réponse…</p>}
        </div>

        {error && <p role="alert" className="error">{error}</p>}
        <form className="chat-form" onSubmit={send}>
          <input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Écrivez votre question ici…"
            aria-label="Votre question"
            maxLength={8000}
          />
          <button disabled={loading || !prompt.trim()}>Envoyer ↗</button>
        </form>
        <p className="privacy-note">
          {conversationId ? "Conversation enregistrée dans votre espace SYNORA." : "Connectez-vous pour enregistrer vos conversations."}
          {" "}Vérifiez les informations importantes à l’aide de sources fiables.
        </p>
      </section>
    </main>
  );
}
