"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AuthActions from "@/components/AuthActions";
import CatalogueStatus from "@/components/CatalogueStatus";
import { LibraryLogo } from "@/components/Logos";

type EritajResource = {
  id: string;
  title: string;
  author?: string | null;
  institution?: string | null;
  year?: number | null;
  language?: string | null;
  source_name: string;
  source_url: string;
  access_url?: string | null;
  access_status?: string | null;
  has_pdf_link?: boolean;\n  has_epub_link?: boolean;\n  document_format?: string | null;
  legal_status?: string | null;
  rights_note?: string | null;
  verification_note?: string | null;
  document_type: string;
};

const categories = [
  { title: "Œuvres haïtiennes", value: "Œuvres haïtiennes", description: "Romans, poésie, essais et autres œuvres liées à Haïti, quelle que soit l’origine de l’auteur.", icon: "book" },
  { title: "Travaux scientifiques", value: "Travaux scientifiques", description: "Articles, mémoires, travaux de licence, masters, thèses et doctorats.", icon: "research" },
  { title: "Textes juridiques", value: "Textes juridiques", description: "Constitutions, lois, décrets, codes et autres textes officiels.", icon: "law" }
];

export default function EritajLiterePage() {
  const [selectedCategory, setSelectedCategory] = useState("");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [resources, setResources] = useState<EritajResource[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedCategory) {
      setResources([]);
      setTotal(0);
      return;
    }

    const controller = new AbortController();
    async function loadResources() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ category: selectedCategory });
        if (appliedQuery) params.set("q", appliedQuery);
        const response = await fetch(`/api/eritaj-litere?${params.toString()}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "La collection est momentanément indisponible.");
        setResources(data.resources ?? []);
        setTotal(data.total ?? 0);
      } catch (err) {
        if (controller.signal.aborted) return;
        setResources([]);
        setTotal(0);
        setError(err instanceof Error ? err.message : "Erreur de chargement.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadResources();
    return () => controller.abort();
  }, [selectedCategory, appliedQuery]);

  const selectedTitle = categories.find((category) => category.value === selectedCategory)?.title;

  return (
    <main className="shell section-shell eritaj-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>SYNORA HÉRITAGE LITTÉRAIRE</small></span>
        </Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}><AuthActions /><Link className="back-link" href="/">← Accueil</Link></div>
      </header>

      <section className="library-banner">
        <div>
          <p className="eyebrow">SYNORA · HÉRITAGE LITTÉRAIRE · HAÏTI ET RECHERCHE</p>
          <h1>SYNORA <em>HÉRITAGE LITTÉRAIRE</em></h1>
          <p className="intro">Un espace consacré à la conservation, au classement et à la consultation des œuvres littéraires, des recherches, des publications académiques et des textes juridiques.</p>
        </div>
        <div className="banner-art"><LibraryLogo size={130} /><span>PRÉSERVER · CLASSER · TRANSMETTRE</span></div>
      </section>

      <CatalogueStatus module="heritage" />
      <section className="catalog-panel">
        <div className="section-heading">
          <div><span className="eyebrow">STRUCTURE DU CATALOGUE</span><h2>Explorer les collections</h2></div>
          <span className="source-pill">3 grandes collections</span>
        </div>
        <p className="intro">Choisissez une collection pour consulter les ressources publiées depuis les tables SYNORA correspondantes. Les notices publiées restent consultables, même lorsque le fichier ou les droits sont encore à confirmer.</p>
      </section>

      <section className="eritaj-category-grid" aria-label="Catégories SYNORA HÉRITAGE LITTÉRAIRE">
        {categories.map((category) => (
          <button
            className={`module redesigned-module eritaj-category-card ${selectedCategory === category.value ? "selected" : ""}`}
            type="button"
            key={category.value}
            aria-pressed={selectedCategory === category.value}
            onClick={() => { setSelectedCategory(category.value); setQuery(""); setAppliedQuery(""); }}
          >
            <span className="module-topline">
              <span className="module-logo"><span className="module-emblem heritage-collection-icon" aria-hidden="true">{category.icon === "book" ? "📚" : category.icon === "research" ? "🔬" : "⚖️"}</span></span>
              <span className="module-kicker">COLLECTION HÉRITAGE LITTÉRAIRE</span>
            </span>
            <h2>{category.title}</h2>
            <p>{category.description}</p>
            <span className="arrow">Explorer cette catégorie ↗</span>
          </button>
        ))}
      </section>

      {selectedCategory && (
        <section className="eritaj-results">
          <div className="eritaj-results-heading">
            <div><span className="eyebrow">COLLECTION SÉLECTIONNÉE</span><h2>{selectedTitle}</h2></div>
            <span>{total} ressource(s)</span>
          </div>
          <form className="eritaj-search" onSubmit={(event) => { event.preventDefault(); setAppliedQuery(query.trim()); }}>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un titre, un auteur ou une source…" aria-label="Rechercher dans cette collection" />
            <button type="submit" disabled={loading}>{loading ? "Recherche…" : "Rechercher"}</button>
          </form>
          {error && <p className="error" role="alert">{error}</p>}
          {loading && <p className="eritaj-status">Chargement de la collection…</p>}
          {!loading && !error && resources.length === 0 && (
            <div className="eritaj-empty">
              <span className="eritaj-empty-icon">◇</span>
              <h3>Aucune notice ne correspond à cette recherche.</h3>
              <p>Essayez un autre titre, auteur ou mot-clé.</p>
            </div>
          )}
          <div className="eritaj-document-grid">
            {resources.map((resource) => {
              const target = resource.access_url || resource.source_url;
              const action = resource.access_url
                ? resource.document_type === "legal" ? "Consulter la source officielle ↗" : "Ouvrir le PDF dans SYNORA ↗"
                : "Consulter la notice ↗";
              return (
                <article className="eritaj-document" key={resource.id}>
                  <span className="eritaj-doc-type">{resource.document_type === "legal" ? "TEXTE JURIDIQUE" : resource.document_type === "academic" ? "RESSOURCE ACADÉMIQUE" : "ŒUVRE LITTÉRAIRE"}</span>
                  <h3>{resource.title}</h3>
                  <p>{[resource.author, resource.institution, resource.year, resource.language?.toUpperCase()].filter(Boolean).join(" · ")}</p>
                  <small>Source : {resource.source_name}</small>
                  {resource.legal_status && <small>Statut juridique : {resource.legal_status}</small>}
                  {resource.has_pdf_link && <small>{resource.access_url ? "PDF vérifié et autorisé." : "PDF repéré — source à confirmer ; fichier non accessible pour le moment."}</small>}\n                  {resource.has_epub_link && <small>Format EPUB repéré — source et droits à confirmer ; fichier non accessible pour le moment.</small>}\n                  {!resource.has_pdf_link && !resource.has_epub_link && <small>Source à confirmer — notice bibliographique publiée ; fichier non vérifié ou non disponible.</small> }
                  {resource.document_format && <small>Format détecté : {resource.document_format}</small>}\n                  {resource.rights_note && <small>{resource.rights_note}</small>}
                  {target && (resource.access_url
                    ? <Link href={`/lecteur-document?url=${encodeURIComponent(target)}&title=${encodeURIComponent(resource.title)}&retour=${encodeURIComponent("/eritaj-litere")}`}>{action}</Link>
                    : <a href={target} target="_blank" rel="noopener noreferrer">{action}</a>)}
                </article>
              );
            })}
          </div>
        </section>
      )}

      <aside className="rights-note">
        <b>Consultation et respect des droits</b>
        <p>Les notices et liens de consultation renvoient aux sources d’origine. SYNORA n’héberge pas automatiquement les fichiers. La lecture et le téléchargement dépendent des droits et des conditions d’accès de chaque document.</p>
      </aside>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Préserver • Classer • Transmettre</span></footer>
    </main>
  );
}
