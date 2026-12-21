"use client";

import { useState } from "react";
import Link from "next/link";
import { AILogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";

type Message = { role: "user" | "assistant"; content: string; image?: string };
type AnalysisMode = "general" | "complex" | "research" | "project" | "data";

const modes: { value: AnalysisMode; label: string; description: string }[] = [
  { value: "general", label: "Général", description: "Questions et explications courantes" },
  { value: "complex", label: "Problèmes complexes", description: "Diagnostic, options, risques et plan d’action" },
  { value: "research", label: "Recherche scientifique", description: "Problématique, méthode et analyse scientifique" },
  { value: "project", label: "Gestion de projet", description: "Objectifs, activités, budget et suivi-évaluation" },
  { value: "data", label: "Analyse de données", description: "Variables, qualité, statistiques et interprétation" }
];

const starters = [
  "Explique-moi un concept de sociologie",
  "Aide-moi à structurer un travail de recherche",
  "Résume un texte que je vais partager",
  "Propose un plan de dissertation"
];
function renderMessageContent(content: string) {
  const inline = (value: string) => value.split(/(\\*\\*[^*]+\\*\\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part
  );

  return content.trim().split(/\\n{2,}/).filter(Boolean).map((block, index) => {
    const lines = block.split("\\n").map(line => line.trim()).filter(Boolean);
    const heading = lines.length === 1 ? lines[0].match(/^#{1,3}\\s+(.+)$/) : null;
    if (heading) return <h3 key={index}>{inline(heading[1])}</h3>;
    if (lines.length && lines.every(line => /^[-*•]\\s+/.test(line))) {
      return <ul key={index}>{lines.map((line, itemIndex) => <li key={itemIndex}>{inline(line.replace(/^[-*•]\\s+/, ""))}</li>)}</ul>;
    }
    if (lines.length && lines.every(line => /^\\d+[.)]\\s+/.test(line))) {
      return <ol key={index}>{lines.map((line, itemIndex) => <li key={itemIndex}>{inline(line.replace(/^\\d+[.)]\\s+/, ""))}</li>)}</ol>;
    }
    return <p key={index}>{lines.map((line, lineIndex) => <React.Fragment key={lineIndex}>{lineIndex > 0 && <br />}{inline(line)}</React.Fragment>)}</p>;
  });
}
const MAX_IMAGE_SIZE = 3 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Lecture de l’image impossible."));
    reader.onerror = () => reject(new Error("Lecture de l’image impossible."));
    reader.readAsDataURL(file);
  });
}

export default function AIPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imageName, setImageName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [mode, setMode] = useState<AnalysisMode>("general");

  async function chooseImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError("Format non pris en charge. Utilisez PNG, JPEG, WEBP ou GIF.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError("L’image dépasse 3 Mo. Choisissez un fichier plus léger.");
      return;
    }
    try {
      setImage(await readImage(file));
      setImageName(file.name);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de lire cette image.");
    }
  }

  async function send(event?: React.FormEvent, starterText = prompt) {
    event?.preventDefault();
    const question = starterText.trim() || (image ? "Analyse cette image et explique ce qu’elle contient." : "");
    if ((!question && !image) || loading) return;

    const previousMessages = image ? messages.map(message => message.image ? { ...message, image: undefined } : message) : messages;
    const next: Message[] = [...previousMessages, { role: "user", content: question, ...(image ? { image } : {}) }];
    setMessages(next);
    setPrompt("");
    setImage(null);
    setImageName("");
    setLoading(true);
    setError("");

    const apiMessages = next.map(message => ({
      role: message.role,
      content: message.image
        ? [
            { type: "text" as const, text: message.content },
            { type: "image_url" as const, image_url: { url: message.image, detail: "auto" as const } }
          ]
        : message.content
    }));

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages, conversationId, mode })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erreur de l’assistant.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
      if (data.conversationId) setConversationId(data.conversationId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  const selectedMode = modes.find(item => item.value === mode) ?? modes[0];

  return (
    <main className="shell section-shell ai-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><AILogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>ESPACE INTELLIGENCE ARTIFICIELLE</small></span>
        </Link>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <AuthActions />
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
        <div className="chat-top"><span className="online-dot" /> SYNORA AI <small>Assistant de recherche et d’apprentissage · texte et images</small></div>
        <div className="chat" aria-live="polite">
          {messages.length === 0 ? (
            <div className="chat-welcome">
              <AILogo size={64} />
              <h2>Que souhaitez-vous comprendre aujourd’hui ?</h2>
              <p>Choisissez un mode de travail, posez une question ou joignez une image à analyser.</p>
              <div className="starter-grid">
                {starters.map(starter => <button type="button" key={starter} onClick={() => send(undefined, starter)}>{starter} ↗</button>)}
              </div>
            </div>
          ) : messages.map((message, index) => (
            <article className={"message " + message.role} key={index}>
              <b>{message.role === "user" ? "Vous" : "SYNORA AI"}</b>
              {message.content && <div className="ai-message-content">{renderMessageContent(message.content)}</div>}
              {message.image && <img src={message.image} alt="Image envoyée pour analyse" style={{ display: "block", maxWidth: "min(100%, 360px)", maxHeight: 280, objectFit: "contain", borderRadius: 12, marginTop: 8 }} />}
            </article>
          ))}
          {loading && <p className="typing">SYNORA AI analyse votre demande…</p>}
        </div>

        {error && <p role="alert" className="error">{error}</p>}
        {image && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px" }}>
            <img src={image} alt="Aperçu de l’image à envoyer" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }} />
            <span style={{ flex: 1, fontSize: 13 }}>{imageName}</span>
            <button type="button" onClick={() => { setImage(null); setImageName(""); }} aria-label="Retirer l’image">Retirer</button>
          </div>
        )}

        <div style={{ display: "grid", gap: 5, padding: "10px 14px 4px" }}>
          <label htmlFor="synora-ai-mode" style={{ fontSize: 12, fontWeight: 700 }}>MODE DE TRAVAIL</label>
          <select
            id="synora-ai-mode"
            value={mode}
            onChange={event => setMode(event.target.value as AnalysisMode)}
            disabled={loading}
            style={{ width: "100%", minHeight: 42, borderRadius: 10, padding: "8px 12px", border: "1px solid var(--line, #d8dce5)", background: "var(--surface, #fff)", color: "inherit" }}
          >
            {modes.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <small style={{ opacity: 0.75 }}>{selectedMode.description}</small>
        </div>

        <form className="chat-form" onSubmit={send}>
          <label htmlFor="synora-image-upload" style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", padding: "0 12px", whiteSpace: "nowrap" }}>＋ Image</label>
          <input id="synora-image-upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={chooseImage} style={{ display: "none" }} />
          <input value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Écrivez votre question ici…" aria-label="Votre question" />
          <button disabled={loading || (!prompt.trim() && !image)}>Envoyer ↗</button>
        </form>
        <p className="privacy-note">
          {conversationId ? "Conversation enregistrée dans votre espace SYNORA." : "Connectez-vous pour enregistrer vos conversations."}
          {" "}Une seule image est conservée à la fois pour l’analyse ; seul le texte de la conversation est enregistré dans l’historique.
          {" "}Vérifiez les informations importantes à l’aide de sources fiables.
        </p>
      </section>
    </main>
  );
}
