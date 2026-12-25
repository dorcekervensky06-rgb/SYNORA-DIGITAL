"use client";

import { Fragment, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { AILogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";

type Message = { role: "user" | "assistant"; content: string; image?: string };
type AnalysisMode = "general" | "writing" | "editing" | "complex" | "research" | "project" | "data";
type ConversationSummary = { id: string; title: string; updated_at: string };
type StoredMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };

const modes: { value: AnalysisMode; label: string; description: string }[] = [
  { value: "general", label: "Général", description: "Questions et explications courantes" },
  { value: "writing", label: "Rédaction approfondie", description: "Dissertations longues, essais, analyses critiques et rapports développés" },
  { value: "editing", label: "Révision et amélioration", description: "Corriger, reformuler, restructurer et approfondir un texte complet" },
  { value: "complex", label: "Problèmes complexes", description: "Diagnostic, options, risques et plan d’action" },
  { value: "research", label: "Recherche scientifique", description: "Problématique, méthode et analyse scientifique" },
  { value: "project", label: "Gestion de projet", description: "Objectifs, activités, budget et suivi-évaluation" },
  { value: "data", label: "Analyse de données", description: "Variables, qualité, statistiques et interprétation" }
];

const starters = [
  "Explique-moi un concept de sociologie",
  "Aide-moi à structurer un travail de recherche",
  "Résume un texte que je vais partager",
  "Propose un plan de dissertation",
  "Rédige une dissertation approfondie sur un sujet de mon choix",
  "Révise et améliore intégralement mon texte sans changer mes idées"
];
function renderMessageContent(content: string) {
  const inline = (value: string) => value.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part
  );

  return content.trim().split(/\n{2,}/).filter(Boolean).map((block, index) => {
    const lines = block.split("\n").map(line => line.trim()).filter(Boolean);
    const heading = lines.length === 1 ? lines[0].match(/^#{1,3}\s+(.+)$/) : null;
    if (heading) return <h3 key={index}>{inline(heading[1])}</h3>;
    if (lines.length && lines.every(line => /^[-*•]\s+/.test(line))) {
      return <ul key={index}>{lines.map((line, itemIndex) => <li key={itemIndex}>{inline(line.replace(/^[-*•]\s+/, ""))}</li>)}</ul>;
    }
    if (lines.length && lines.every(line => /^\d+[.)]\s+/.test(line))) {
      return <ol key={index}>{lines.map((line, itemIndex) => <li key={itemIndex}>{inline(line.replace(/^\d+[.)]\s+/, ""))}</li>)}</ol>;
    }
    return <p key={index}>{lines.map((line, lineIndex) => <Fragment key={lineIndex}>{lineIndex > 0 && <br />}{inline(line)}</Fragment>)}</p>;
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
  const [notice, setNotice] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [mode, setMode] = useState<AnalysisMode>("general");
  const [history, setHistory] = useState<ConversationSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [documentContext, setDocumentContext] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState("");
  const [documentPageCount, setDocumentPageCount] = useState<number | null>(null);
  const [documentType, setDocumentType] = useState<"PDF" | "tableur">("PDF");
  const [spreadsheetSummary, setSpreadsheetSummary] = useState("");
  const [documentLoading, setDocumentLoading] = useState(false);

  async function refreshHistory() {
    setHistoryLoading(true);
    try {
      const response = await fetch("/api/ai", { method: "GET", cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      setHistory(Array.isArray(data.conversations) ? data.conversations : []);
    } catch {
      // L’historique reste facultatif : une panne ici ne bloque pas le chat.
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => { void refreshHistory(); }, []);

  async function openConversation(id: string) {
    if (loading) return;
    setError("");
    try {
      const response = await fetch(`/api/ai?conversationId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible d’ouvrir cette conversation.");
      const restored = (data.messages as StoredMessage[]).map(message => ({ role: message.role, content: message.content }));
      setMessages(restored);
      setConversationId(id);
      setDocumentContext(null);
      setDocumentName("");
      setDocumentPageCount(null);
      setSpreadsheetSummary("");
      setImage(null);
      setImageName("");
      setPrompt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d’ouvrir cette conversation.");
    }
  }

  function startNewConversation() {
    if (loading) return;
    setMessages([]);
    setConversationId(null);
    setPrompt("");
    setImage(null);
    setImageName("");
    setDocumentContext(null);
    setDocumentName("");
    setDocumentPageCount(null);
    setSpreadsheetSummary("");
    setDocumentType("PDF");
    setError("");
  }

  async function send(event?: FormEvent, starterText = prompt) {
    event?.preventDefault();
    const question = starterText.trim() || (image ? "Analyse cette image et explique ce qu’elle contient." : documentContext ? documentType === "PDF" ? "Analyse le document PDF joint. Présente son sujet, sa structure, ses idées principales et ses limites." : "Analyse ce tableur en détail. Identifie les variables, la structure, la qualité des données, les tendances descriptives, les anomalies éventuelles et les limites. Distingue les constats des hypothèses et ne fabrique aucun résultat." : "");
    if ((!question && !image && !documentContext) || loading || documentLoading) return;

    const previousMessages = image ? messages.map(message => message.image ? { ...message, image: undefined } : message) : messages;
    const next: Message[] = [...previousMessages, { role: "user", content: question, ...(image ? { image } : {}) }];
    setMessages(next);
    setPrompt("");
    setImage(null);
    setImageName("");
    setLoading(true);
    setError("");
    setNotice("");

    // Keep the initial request plus the most recent context within the API limit.
    const contextMessages = next.length > 20 ? [next[0], ...next.slice(-19)] : next;
    const apiMessages = contextMessages.map(message => ({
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
        body: JSON.stringify({ messages: apiMessages, conversationId, mode, documentContext: documentContext || undefined, documentName: documentName || undefined })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erreur de l’assistant.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
      if (typeof data.warning === "string" && data.warning) setNotice(data.warning);
      if (data.conversationId) setConversationId(data.conversationId);
      void refreshHistory();
    } catch (err) {
      // Roll back the optimistic message and restore its input for a clean retry.
      setMessages(previousMessages);
      setNotice("");
      setPrompt(question);
      if (image) {
        setImage(image);
        setImageName(imageName);
      }
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  async function chooseSelectedFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");

    const extension = file.name.toLowerCase().split(".").pop();
    const isImage = ACCEPTED_IMAGE_TYPES.includes(file.type);
    const isPdf = file.type === "application/pdf" || extension === "pdf";
    const isSpreadsheet = ["xlsx", "xlsm", "csv"].includes(extension || "");

    if (isImage) {
      if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        setError("Format d’image non pris en charge. Utilisez PNG, JPEG, WebP ou GIF.");
        return;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setError("L’image ne doit pas dépasser 3 Mo.");
        return;
      }
      try {
        const dataUrl = await readImage(file);
        setImage(dataUrl);
        setImageName(file.name);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Impossible de lire cette image.");
      }
      return;
    }

    if (!isPdf && !isSpreadsheet) {
      setError("Format non pris en charge. Ajoutez une image (PNG, JPEG, WebP, GIF), un PDF, un fichier Excel ou un CSV.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("Le document ne doit pas dépasser 4 Mo.");
      return;
    }

    setDocumentLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const endpoint = isPdf ? "/api/ai/document" : "/api/ai/spreadsheet";
      const response = await fetch(endpoint, { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Impossible de lire ce document.");
      }

      setDocumentContext(typeof data.text === "string" ? data.text : "");
      setDocumentName(typeof data.fileName === "string" ? data.fileName : file.name);
      setDocumentType(isPdf ? "PDF" : "tableur");
      setDocumentPageCount(typeof data.pageCount === "number" ? data.pageCount : null);
      setSpreadsheetSummary(
        Array.isArray(data.sheets)
          ? data.sheets.map((sheet: { name?: string; rows?: number; columns?: number }) =>
              `${sheet.name || "Feuille"} : ${sheet.rows ?? 0} lignes × ${sheet.columns ?? 0} colonnes`
            ).join(" · ")
          : typeof data.sheetCount === "number"
            ? `${data.sheetCount} feuille(s) · ${data.rowCount ?? 0} ligne(s)`
            : ""
      );
      if (data.truncated) {
        setError("Le document est volumineux : une partie seulement a été transmise à SYNORA AI pour analyse.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de lire ce document.");
    } finally {
      setDocumentLoading(false);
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
        <div aria-label="Historique des conversations" style={{ display: "flex", alignItems: "center", gap: 8, overflowX: "auto", padding: "10px 14px", borderBottom: "1px solid var(--line, #e5e7eb)" }}>
          <button type="button" onClick={startNewConversation} disabled={loading} style={{ flex: "0 0 auto", borderRadius: 9, padding: "8px 12px", fontWeight: 700 }}>＋ Nouvelle</button>
          {historyLoading && <small style={{ opacity: 0.65 }}>Chargement…</small>}
          {!historyLoading && history.length === 0 && <small style={{ opacity: 0.65 }}>Aucune conversation enregistrée</small>}
          {history.map(item => <button key={item.id} type="button" onClick={() => void openConversation(item.id)} disabled={loading} title={item.title} style={{ flex: "0 0 auto", maxWidth: 210, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", borderRadius: 9, padding: "8px 10px", border: item.id === conversationId ? "1px solid var(--accent, #64748b)" : "1px solid var(--line, #e5e7eb)", background: item.id === conversationId ? "var(--surface, #f8fafc)" : "transparent" }}>{item.title || "Conversation sans titre"}</button>)}
        </div>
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
        {notice && <p role="status" className="privacy-note">{notice}</p>}
        {documentContext && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderTop: "1px solid var(--line)" }}>
            <span aria-hidden="true" style={{ fontSize: 24 }}>📄</span>
            <span style={{ flex: 1, minWidth: 0, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{documentName} · {documentType === "PDF" ? `${documentPageCount ?? "?"} page(s) · PDF prêt pour l’analyse` : spreadsheetSummary}</span>
            <button type="button" onClick={() => { setDocumentContext(null); setDocumentName(""); setDocumentPageCount(null); setSpreadsheetSummary(""); }} aria-label="Retirer le PDF">Retirer</button>
          </div>
        )}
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

        <form className="chat-form" onSubmit={send} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "stretch", gap: 10, margin: "0 14px", padding: 10 }}>
          <textarea
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
            placeholder="Écrivez votre message ici…"
            aria-label="Votre message à SYNORA AI"
            rows={5}
            maxLength={8000}
            spellCheck
            disabled={loading || documentLoading}
            onKeyDown={event => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                void send();
              }
            }}
            style={{ gridColumn: "1 / -1", display: "block", boxSizing: "border-box", width: "100%", minWidth: 0, minHeight: 160, maxHeight: 360, resize: "vertical", border: "1px solid #9fc8df", borderRadius: 12, outline: "none", background: "#ffffff", color: "#15364d", padding: "16px", font: "inherit", fontSize: 16, lineHeight: 1.65, textAlign: "left" }}
          />
          <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", gap: 8, padding: "0 2px", color: "#557083", fontSize: 11 }}>
            <span>Entrée pour écrire un nouveau paragraphe · Ctrl/⌘ + Entrée pour envoyer</span>
            <span>{prompt.length}/8000</span>
          </div>
          <label htmlFor="synora-file-upload" style={{ cursor: documentLoading ? "wait" : "pointer", display: "inline-flex", minHeight: 46, alignItems: "center", justifyContent: "center", padding: "0 16px", whiteSpace: "nowrap", border: "1px solid #8bbbd8", borderRadius: 10, background: "#ffffff", color: "#15364d", fontSize: 13, fontWeight: 700, opacity: documentLoading ? 0.6 : 1 }}>
            {documentLoading ? "Lecture du fichier…" : "＋ Ajouter un fichier"}
          </label>
          <input
            id="synora-file-upload"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf,.xlsx,.xlsm,.csv"
            onChange={chooseSelectedFile}
            disabled={documentLoading || loading}
            style={{ display: "none" }}
          />
          <button type="submit" disabled={loading || documentLoading || (!prompt.trim() && !image && !documentContext)} style={{ minHeight: 46, padding: "0 20px" }}>Envoyer ↗</button>
        </form>
        <p className="privacy-note">
          SYNORA AI et l’historique sont réservés aux utilisateurs connectés. Les échanges réussis sont conservés dans votre espace SYNORA.
          {" "}Les PDF et tableurs sont lus temporairement pour l’analyse ; les fichiers et leur contenu extrait ne sont pas archivés. Seuls les messages de la conversation sont enregistrés.
          {" "}Vérifiez les informations importantes à l’aide de sources fiables.
        </p>
      </section>
    </main>
  );
}
