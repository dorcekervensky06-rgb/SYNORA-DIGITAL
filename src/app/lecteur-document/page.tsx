"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function documentEmbedUrl(raw: string) {
  const parsed = new URL(raw);
  if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("URL de document invalide.");
  }
  const externalOnly = parsed.protocol === "http:";
  if (!externalOnly && parsed.hostname === "drive.google.com") {
    const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    if (match?.[1]) return { url: parsed.toString(), embedUrl: "https://drive.google.com/file/d/" + match[1] + "/preview", externalOnly };
  }
  return { url: parsed.toString(), embedUrl: externalOnly ? "" : parsed.toString(), externalOnly };
}

function DocumentReaderContent() {
  const params = useSearchParams();
  const [authState, setAuthState] = useState<"checking" | "authenticated" | "unauthenticated">("checking");

  useEffect(() => {
    let active = true;
    createClient().auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error || !data.user) {
        setAuthState("unauthenticated");
        const next = window.location.pathname + window.location.search;
        window.location.replace("/connexion?next=" + encodeURIComponent(next));
      } else {
        setAuthState("authenticated");
      }
    }).catch(() => {
      if (active) setAuthState("unauthenticated");
      const next = window.location.pathname + window.location.search;
      window.location.replace("/connexion?next=" + encodeURIComponent(next));
    });
    return () => { active = false; };
  }, []);
  const rawUrl = params.get("url") ?? "";
  const title = params.get("title") ?? "Document";
  const retour = params.get("retour") ?? "/bibliotheque";
  const safeRetour = ["/bibliotheque", "/tchala-ueh", "/baccalaureat", "/eritaj-litere"].includes(retour) ? retour : "/bibliotheque";
  const result = useMemo(() => {
    try { return { ...documentEmbedUrl(rawUrl), error: "" }; }
    catch { return { url: "", embedUrl: "", externalOnly: false, error: "Le lien de ce document est absent ou invalide." }; }
  }, [rawUrl]);

  if (authState !== "authenticated") return <main className="shell section-shell"><section className="catalog-panel"><p className="eyebrow">ACCÈS RÉSERVÉ AUX MEMBRES</p><h1>Connexion requise</h1><p>Connectez-vous ou créez un compte SYNORA pour consulter les documents.</p><Link className="pwa-install-button" href={"/connexion?next=" + encodeURIComponent("/lecteur-document" + window.location.search)}>Se connecter</Link></section></main>;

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
          {result.externalOnly ? (
            <p style={{ padding: 18, background: "#fff8e8", borderRadius: 10, color: "#72521b" }}>Cette source utilise une adresse HTTP non chiffrée. Pour protéger votre connexion, SYNORA ne l’intègre pas dans le lecteur ; ouvrez-la directement avec le bouton ci-dessus.</p>
          ) : (
            <div style={{ width: "100%", height: "min(78vh, 900px)", minHeight: 480, background: "#edf3f8", border: "1px solid #d8e2ea", borderRadius: 12, overflow: "hidden" }}>
              <iframe title={"Consultation : " + title} src={result.embedUrl} style={{ width: "100%", height: "100%", border: 0, background: "#fff" }} allow="autoplay" referrerPolicy="no-referrer" />
            </div>
          )}
          <p style={{ color: "#526b7d", fontSize: 13, lineHeight: 1.6, marginTop: 12 }}>Si la bibliothèque d’origine interdit l’affichage intégré, utilisez « Ouvrir la source dans un nouvel onglet ». Le document reste hébergé par sa source d’origine.</p>
        </>}
      </section>
    </main>
  );
}

export default function DocumentReaderPage() {
  return <Suspense fallback={<main className="shell section-shell"><p>Ouverture du document…</p></main>}><DocumentReaderContent /></Suspense>;
}
