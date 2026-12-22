"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function documentEmbedUrl(raw: string) {
  const parsed = new URL(raw);
  if (parsed.protocol !== "https:") throw new Error("URL non sécurisée");
  if (parsed.hostname === "drive.google.com") {
    const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    if (match?.[1]) return "https://drive.google.com/file/d/" + match[1] + "/preview";
  }
  return parsed.toString();
}

function DocumentReaderContent() {
  const params = useSearchParams();
  const rawUrl = params.get("url") ?? "";
  const title = params.get("title") ?? "Document";
  const retour = params.get("retour") ?? "/bibliotheque";
  const safeRetour = ["/bibliotheque", "/tchala-ueh", "/baccalaureat", "/eritaj-litere"].includes(retour) ? retour : "/bibliotheque";
  const result = useMemo(() => {
    try { return { url: documentEmbedUrl(rawUrl), error: "" }; }
    catch { return { url: "", error: "Le lien de ce document est absent ou invalide." }; }
  }, [rawUrl]);

  return (
    <main className="shell section-shell" style={{ minHeight: "80vh" }}>
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SYNORA <b>DIGITAL</b><small>LECTEUR DE DOCUMENTS</small></span></Link>
        <Link className="back-link" href={safeRetour}>← Retour au catalogue</Link>
      </header>
      <section style={{ margin: "22px 0", padding: "clamp(16px,3vw,28px)", border: "1px solid #d9e8f3", borderRadius: 18, background: "#fff" }}>
        <p className="eyebrow">ESPACE DE CONSULTATION SYNORA</p>
        <h1 style={{ fontSize: "clamp(22px,4vw,32px)", margin: "8px 0 14px", overflowWrap: "anywhere" }}>{title}</h1>
        {result.error ? <p role="alert">{result.error}</p> : <>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
            <a className="pwa-install-button" href={result.url} target="_blank" rel="noopener noreferrer">Ouvrir la source dans un nouvel onglet ↗</a>
          </div>
          <div style={{ width: "100%", height: "min(78vh, 900px)", minHeight: 480, background: "#edf3f8", border: "1px solid #d8e2ea", borderRadius: 12, overflow: "hidden" }}>
            <iframe title={"Consultation : " + title} src={result.url} style={{ width: "100%", height: "100%", border: 0, background: "#fff" }} allow="autoplay" referrerPolicy="no-referrer" />
          </div>
          <p style={{ color: "#526b7d", fontSize: 13, lineHeight: 1.6, marginTop: 12 }}>Si la bibliothèque d’origine interdit l’affichage intégré, utilisez « Ouvrir la source dans un nouvel onglet ». Le document reste hébergé par sa source d’origine.</p>
        </>}
      </section>
    </main>
  );
}

export default function DocumentReaderPage() {
  return <Suspense fallback={<main className="shell section-shell"><p>Ouverture du document…</p></main>}><DocumentReaderContent /></Suspense>;
}
