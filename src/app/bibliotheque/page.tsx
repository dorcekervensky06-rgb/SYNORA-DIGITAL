"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";

type Book = {
  id: string;
  title: string;
  subtitle?: string | null;
  authors?: string[] | null;
  publisher?: string | null;
  publication_year?: number | null;
  language?: string | null;
  description?: string | null;
  subjects?: string[] | null;
  rights_status: string;
  rights_note?: string | null;
  access_url?: string | null;
  source_url?: string | null;
  cover_url?: string | null;
};

const topics = [
  "Sociologie",
  "Histoire",
  "Philosophie",
  "Sciences politiques",
  "Économie",
  "Développement",
  "Anthropologie",
  "Psychologie sociale",
  "Méthodologie",
  "Gestion de projet"
];

const rightsLabels: Record<string, string> = {
  public_domain_verified: "Domaine public vérifié",
  open_access_licensed: "Open Access — licence identifiée",
  free_access_authorized: "Consultation gratuite autorisée",
  limited_access: "Accès limité",
  bibliographic_record_only: "Notice bibliographique uniquement",
  rights_unverified: "Droits non vérifiés",
  permission_required: "Autorisation nécessaire"
};

export default function LibraryPage() {
  const [query, setQuery] = useState("");
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [total, setTotal] = useState(0);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savingId, setSavingId] = useState("");

  async function search(event?: React.FormEvent, term = query) {
    event?.preventDefault();
    setQuery(term);
    setLoading(true);
    setError("");
    setSearched(true);
    try {
      const response = await fetch(`/api/books?q=${encodeURIComponent(term.trim())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La recherche n’a pas abouti.");
      setBooks(data.books ?? []);
      setTotal(data.total ?? 0);
    } catch (err) {
      setBooks([]);
      setTotal(0);
      setError(err instanceof Error ? err.message : "Erreur de recherche.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initialQuery = new URLSearchParams(window.location.search).get("q") ?? "";
    void search(undefined, initialQuery);
    fetch("/api/saved-books").then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      setSavedIds((data.books ?? []).map((book: Book) => book.id));
    }).catch(() => undefined);
  }, []);

  async function toggleSaved(bookId: string) {
    setSavingId(bookId);
    try {
      const isSaved = savedIds.includes(bookId);
      const response = await fetch(isSaved ? `/api/saved-books?bookId=${encodeURIComponent(bookId)}` : "/api/saved-books", {
        method: isSaved ? "DELETE" : "POST",
        headers: isSaved ? undefined : { "Content-Type": "application/json" },
        body: isSaved ? undefined : JSON.stringify({ bookId })
      });
      const data = await response.json();
      if (response.status === 401) { window.location.assign("/connexion"); return; }
      if (!response.ok) throw new Error(data.error || "Impossible de modifier votre collection.");
      setSavedIds(current => isSaved ? current.filter(id => id !== bookId) : [...current, bookId]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally { setSavingId(""); }
  }

  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>ESPACE DOCUMENTAIRE</small></span>
        </Link>
        <div className="ai-header-links"><Link className="back-link" href="/mes-livres">Mes livres</Link><Link className="back-link" href="/">← Accueil</Link></div>
      </header>

      <section className="library-banner">
        <div>
          <p className="eyebrow">SYNORA · BIBLIOTHÈQUE NUMÉRIQUE</p>
          <h1>Le savoir à<br /><em>explorer.</em></h1>
          <p className="intro">Un catalogue documentaire géré par SYNORA pour rechercher des livres, des auteurs et des ressources académiques.</p>
        </div>
        <div className="banner-art">
          <LibraryLogo size={130} />
          <span>CATALOGUE INTERNE · RECHERCHE · SAVOIR</span>
        </div>
      </section>

      <section className="catalog-panel">
        <div className="section-heading">
          <div><span className="eyebrow">CATALOGUE SYNORA</span><h2>Que souhaitez-vous trouver ?</h2></div>
          <span className="source-pill">Base de données SYNORA</span>
        </div>
        <form className="search" onSubmit={(event) => search(event)}>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Titre, auteur, discipline, mot-clé…" aria-label="Rechercher dans le catalogue SYNORA" />
          <button disabled={loading}>{loading ? "Recherche…" : "Rechercher"}</button>
        </form>
        <div className="topics">
          <span>Explorer par thème</span>
          {topics.map((topic) => <button type="button" key={topic} onClick={() => search(undefined, topic)}>{topic}</button>)}
        </div>
      </section>

      <section className="catalog-results">
        <div className="section-heading">
          <div><span className="eyebrow">COLLECTION SYNORA</span><h2>{searched ? "Résultats du catalogue" : "Découvrez les ressources"}</h2></div>
          {searched && <span className="result-count">{total} résultat(s)</span>}
        </div>

        {error && <p role="alert" className="error">{error}</p>}
        {!searched && (
          <div className="empty-state">
            <LibraryLogo size={66} />
            <h3>Votre catalogue indépendant</h3>
            <p>Les recherches sont désormais prévues sur la base de données SYNORA, sans interrogation de Z-Library ni d’Open Library.</p>
            <p>Les notices apparaîtront ici après leur ajout et leur validation par l’administration.</p>
          </div>
        )}
        {searched && !loading && books.length === 0 && !error && (
          <div className="empty-state"><p>Aucune référence trouvée dans le catalogue interne. Essayez un autre mot-clé.</p></div>
        )}
        <div className="results">
          {books.map((book) => (
            <article className="book" key={book.id}>
              <div className="book-cover">
                {book.cover_url ? <img src={book.cover_url} alt={`Couverture de ${book.title}`} loading="lazy" /> : <LibraryLogo size={58} />}
              </div>
              <div className="book-info">
                <h3>{book.title}</h3>
                {book.subtitle && <p>{book.subtitle}</p>}
                <p>{book.authors?.join(", ") || "Auteur non renseigné"}</p>
                <small>{[book.publication_year, book.publisher, book.language?.toUpperCase()].filter(Boolean).join(" · ")}</small>
                <small>{rightsLabels[book.rights_status] ?? "Statut des droits à vérifier"}</small>
                {book.access_url ? <a className="arrow" href={book.access_url} target="_blank" rel="noreferrer">Ouvrir le PDF direct ↗</a> : book.source_url ? <a className="arrow" href={book.source_url} target="_blank" rel="noreferrer">Voir la notice bibliographique (PDF non vérifié) ↗</a> : null}
                {book.rights_note && <small>{book.rights_note}</small>}
                <button className={`save-book-button ${savedIds.includes(book.id) ? "saved" : ""}`} type="button" disabled={savingId === book.id} onClick={() => void toggleSaved(book.id)}>{savingId === book.id ? "Enregistrement…" : savedIds.includes(book.id) ? "✓ Dans mes livres" : "+ Ajouter à mes livres"}</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <aside className="rights-note">
        <b>Respect des droits documentaires</b>
        <p>Le catalogue SYNORA conserve des notices bibliographiques indépendantes. L’accès aux fichiers dépend des droits et des autorisations associés à chaque ressource.</p>
      </aside>
    </main>
  );
}
