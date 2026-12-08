"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";

type Exam = {
  id: string;
  year: string;
  subject: string;
  series: string;
  session: string;
  type: "Examen officiel" | "Texte modèle" | "Correction";
  title: string;
  url: string;
};

const years = ["2020", "2021", "2022", "2023", "2024", "2025", "2026"];
const subjects = ["Mathématiques", "Physique", "Chimie", "Sciences de la vie et de la terre", "Philosophie", "Français", "Créole", "Anglais", "Espagnol", "Histoire-Géographie", "Sciences économiques"];
const series = ["SV", "SI", "SES", "SMP", "LLA", "Autre / à préciser"];
const sessions = ["Session ordinaire", "Session de décembre", "Session de rattrapage"];
const types = ["Examen officiel", "Texte modèle", "Correction"] as const;

// Seuls les documents réellement vérifiés et ajoutés seront affichés ici.
const exams: Exam[] = [];

export default function BaccalaureatPage() {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [subject, setSubject] = useState("");
  const [seriesValue, setSeriesValue] = useState("");
  const [session, setSession] = useState("");
  const [type, setType] = useState("");

  const filtered = useMemo(() => exams.filter((exam) =>
    (!query || `${exam.title} ${exam.subject} ${exam.series}`.toLowerCase().includes(query.toLowerCase())) &&
    (!year || exam.year === year) &&
    (!subject || exam.subject === subject) &&
    (!seriesValue || exam.series === seriesValue) &&
    (!session || exam.session === session) &&
    (!type || exam.type === type)
  ), [query, year, subject, seriesValue, session, type]);

  const reset = () => {
    setQuery(""); setYear(""); setSubject(""); setSeriesValue(""); setSession(""); setType("");
  };

  return (
    <main className="shell bac-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={44}/></span>
          <span>SYNORA <b>DIGITAL</b><small>APPRENDRE · CHERCHER · COMPRENDRE · INNOVER</small></span>
        </Link>
        <div className="home-user"><span className="launch-indicator"><i/> Plateforme en lancement</span><AuthActions /></div>
      </header>
      <nav className="home-nav" aria-label="Navigation principale">
        <Link href="/">Accueil</Link>
        <Link href="/bibliotheque">SYNORA Bibliothèque</Link>
        <Link href="/ai">SYNORA AI</Link>
        <Link href="/tchala-ueh">TCHALA UEH</Link>
        <Link className="active" href="/baccalaureat">SYNORA BACCALAURÉAT</Link>
      </nav>

      <section className="bac-hero">
        <p className="eyebrow">ARCHIVES SCOLAIRES · HAÏTI</p>
        <h1>SYNORA <em>BACCALAURÉAT</em></h1>
        <p>Retrouvez les anciens sujets du baccalauréat haïtien et consultez les documents disponibles selon l'année, la matière, la série et la session.</p>
        <div className="bac-hero-tags"><span>2020–2026</span><span>Examens passés</span><span>Corrections disponibles, le cas échéant</span></div>
      </section>

      <section className="bac-search-panel">
        <div className="bac-panel-heading"><div><p className="eyebrow">RECHERCHE DOCUMENTAIRE</p><h2>Filtrer les anciens examens</h2></div><button type="button" className="bac-reset" onClick={reset}>Réinitialiser</button></div>
        <label className="bac-query"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un titre ou une matière..." /></label>
        <div className="bac-filters">
          <label>Année<select value={year} onChange={e => setYear(e.target.value)}><option value="">Toutes les années</option>{years.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Matière<select value={subject} onChange={e => setSubject(e.target.value)}><option value="">Toutes les matières</option>{subjects.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Série<select value={seriesValue} onChange={e => setSeriesValue(e.target.value)}><option value="">Toutes les séries</option>{series.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Session<select value={session} onChange={e => setSession(e.target.value)}><option value="">Toutes les sessions</option>{sessions.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Type de document<select value={type} onChange={e => setType(e.target.value)}><option value="">Tous les types</option>{types.map(v => <option key={v}>{v}</option>)}</select></label>
        </div>
      </section>

      <section className="bac-results">
        <div className="bac-results-heading"><div><p className="eyebrow">BIBLIOTHÈQUE D’EXAMENS</p><h2>Documents disponibles</h2></div><span>{filtered.length} document(s)</span></div>
        {filtered.length ? <div className="bac-document-grid">{filtered.map(exam => <article className="bac-document" key={exam.id}><span className="bac-doc-type">{exam.type}</span><h3>{exam.title}</h3><p>{exam.subject} · Série {exam.series}</p><small>{exam.year} · {exam.session}</small><a href={exam.url} target="_blank" rel="noreferrer">Consulter le document ↗</a></article>)}</div> :
          <div className="bac-empty"><span className="bac-empty-icon">▤</span><h3>Aucun ancien examen ajouté pour le moment</h3><p>Les documents vérifiés apparaîtront ici et pourront être filtrés par année, matière, série et session.</p></div>}
      </section>
      <aside className="bac-note"><b>À propos du classement</b><p>Les examens officiels, les textes modèles et les corrections sont identifiés séparément. Un texte modèle ne sera jamais présenté comme un examen officiel. Les corrections ne seront affichées que lorsqu'elles sont disponibles et vérifiées.</p></aside>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Apprendre • Chercher • Comprendre • Innover</span></footer>
    </main>
  );
}
