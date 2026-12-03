"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";

type Book = { id: string; title: string; subtitle?: string | null; authors?: string[] | null; publisher?: string | null; publication_year?: number | null; language?: string | null; access_url?: string | null; source_url?: string | null; cover_url?: string | null; };

export default function MesLivresPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState("");

  async function loadBooks() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/saved-books");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de charger votre collection.");
      setBooks(data.books ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : "Une erreur est survenue."); }
    finally { setLoading(false); }
  }
  async function removeBook(id: string) {
    setRemoving(id);
    try {
      const response = await fetch("/api/saved-books?bookId=" + encodeURIComponent(id), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Suppression impossible.");
      setBooks(current => current.filter(book => book.id !== id));
    } catch (err) { setError(err instanceof Error ? err.message : "Suppression impossible."); }
    finally { setRemoving(""); }
  }
  useEffect(() => { void loadBooks(); }, []);

  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark"><LibraryLogo size={38} /></span><span>SYNORA <b>DIGITAL</b><small>VOTRE COLLECTION PERSONNELLE</small></span></Link>
        <Link className="back-link" href="/bibliotheque">← Bibliothèque</Link>
      </header>
      <section className="library-banner"><div><p className="eyebrow">ESPACE PERSONNEL</p><h1>Mes <em>livres.</em></h1><p className="intro">Retrouvez ici les ouvrages que vous avez enregistrés depuis la bibliothèque SYNORA.</p></div><div className="banner-art"><LibraryLogo size={110} /><span>VOTRE SÉLECTION · VOTRE ESPACE</span></div></section>
      <section className="catalog-results">
        <div className="section-heading"><div><span className="eyebrow">COLLECTION PRIVÉE</span><h2>Livres enregistrés</h2></div><span className="result-count">{books.length} livre(s)</span></div>
        {loading && <p className="empty-state">Chargement de votre collection…</p>}
        {error && <div className="empty-state"><p role="alert" className="error">{error}</p>{error.toLowerCase().includes("connectez-vous") && <Link className="arrow" href="/connexion">Se connecter ↗</Link>}</div>}
        {!loading && !error && books.length === 0 && <div className="empty-state"><LibraryLogo size={64} /><h3>Votre collection est vide</h3><p>Ouvrez la bibliothèque et utilisez « Ajouter à mes livres » sur les ouvrages que vous souhaitez retrouver ici.</p><Link className="arrow" href="/bibliotheque">Explorer la bibliothèque ↗</Link></div>}
        <div className="results">{books.map(book => <article className="book" key={book.id}><div className="book-cover">{book.cover_url ? <img src={book.cover_url} alt={"Couverture de " + book.title} loading="lazy" /> : <LibraryLogo size={58} />}</div><div className="book-info"><h3>{book.title}</h3>{book.subtitle && <p>{book.subtitle}</p>}<p>{book.authors?.join(", ") || "Auteur non renseigné"}</p><small>{[book.publication_year, book.publisher, book.language?.toUpperCase()].filter(Boolean).join(" · ")}</small>{book.access_url ? <a className="arrow" href={book.access_url} target="_blank" rel="noreferrer">Ouvrir le PDF direct ↗</a> : book.source_url ? <a className="arrow" href={book.source_url} target="_blank" rel="noreferrer">Voir la notice bibliographique ↗</a> : <small>Notice bibliographique — aucun fichier direct associé</small>}<button className="save-book-button saved" type="button" disabled={removing === book.id} onClick={() => void removeBook(book.id)}>{removing === book.id ? "Suppression…" : "Retirer de mes livres"}</button></div></article>)}</div>
      </section>
    </main>
  );
}
