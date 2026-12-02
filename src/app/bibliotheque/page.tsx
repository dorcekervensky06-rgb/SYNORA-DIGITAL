"use client";

import { useState } from "react";

type Book = { key: string; title: string; author_name?: string[]; first_publish_year?: number; edition_count?: number; ia?: string[] };

export default function LibraryPage() {
  const [query,setQuery]=useState("");
  const [books,setBooks]=useState<Book[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setLoading(true); setError("");
    try {
      const response=await fetch(`/api/books?q=${encodeURIComponent(query)}`);
      if(!response.ok) throw new Error("La recherche n’a pas abouti.");
      const data=await response.json(); setBooks(data.books ?? []);
    } catch(e) { setError(e instanceof Error?e.message:"Erreur de recherche."); }
    finally { setLoading(false); }
  }

  return <main className="shell">
    <header className="topbar"><a className="brand" href="/">SYNORA <b>DIGITAL</b></a><a href="/">Accueil</a></header>
    <section className="hero"><p className="eyebrow">SYNORA · BIBLIOTHÈQUE</p><h1>Explorer les<br/><em>connaissances.</em></h1><p className="intro">Recherchez des références bibliographiques dans le catalogue Open Library.</p></section>
    <form className="search" onSubmit={search}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Titre, auteur ou sujet…" aria-label="Recherche de livres"/><button disabled={loading}>{loading?"Recherche…":"Rechercher"}</button></form>
    {error&&<p role="alert" className="error">{error}</p>}
    <section className="results">{books.map(book=><article className="book" key={book.key}><h2>{book.title}</h2><p>{book.author_name?.join(", ")||"Auteur non renseigné"}</p><small>{book.first_publish_year??"Date inconnue"} · {book.edition_count??1} édition(s)</small><a className="arrow" href={`https://openlibrary.org${book.key}`} target="_blank" rel="noreferrer">Consulter la notice ↗</a></article>)}</section>
    <p className="intro">Les notices bibliographiques ne signifient pas que le fichier intégral est librement téléchargeable. L’accès dépend des droits indiqués par la source.</p>
  </main>;
}
