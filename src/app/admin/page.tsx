"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Dashboard = {
  metrics: Record<string, number> | null;
  users: { id: string; display_name: string; role: string; created_at: string }[];
  books: { id: string; title: string; source_name: string; is_published: boolean }[];
  documents: { id: string; title: string; file_name: string; processing_status: string; created_at: string }[];
};

export default function AdminPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("Chargement du tableau de bord…");

  useEffect(() => {
    fetch("/api/admin").then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Accès refusé.");
      setData(result);
      setError("");
    }).catch(reason => setError(reason instanceof Error ? reason.message : "Erreur de chargement."));
  }, []);

  return <main className="shell section-shell">
    <header className="topbar"><Link className="brand" href="/">SYNORA <b>DIGITAL</b><small>ADMINISTRATION</small></Link><Link className="back-link" href="/">← Accueil</Link></header>
    <section className="catalog-panel">
      <p className="eyebrow">ESPACE SÉCURISÉ</p><h1>Administration SYNORA</h1>
      <p className="intro">Vue d’ensemble des utilisateurs, des ressources et des documents personnels.</p>
      {error && <p role="status" className="privacy-note">{error}</p>}
      {data && <>
        <div className="results" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
          {Object.entries(data.metrics ?? {}).map(([key, value]) => <article className="catalog-panel" key={key}><small>{key.replaceAll("_", " ")}</small><h2>{Number(value).toLocaleString("fr-FR")}</h2></article>)}
        </div>
        <h2>Utilisateurs récents</h2><div className="results">{data.users.map(user => <article className="book" key={user.id}><div className="book-info"><b>{user.display_name || "Sans nom"}</b><small>Rôle : {user.role} · {new Date(user.created_at).toLocaleDateString("fr-FR")}</small></div></article>)}</div>
        <h2>Ressources du catalogue</h2><div className="results">{data.books.map(book => <article className="book" key={book.id}><div className="book-info"><b>{book.title}</b><small>{book.source_name} · {book.is_published ? "Publié" : "Non publié"}</small></div></article>)}</div>
        <h2>Documents des utilisateurs</h2><div className="results">{data.documents.map(document => <article className="book" key={document.id}><div className="book-info"><b>{document.title}</b><small>{document.file_name} · {document.processing_status}</small></div></article>)}</div>
      </>}
    </section>
  </main>;
}
