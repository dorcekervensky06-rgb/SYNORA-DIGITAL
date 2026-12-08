"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";

type Exam = {
  id: string;
  year: string;
  series: string;
  type: "Examen officiel" | "Texte modèle";
  title: string;
  url: string;
};

const years = ["2020", "2021", "2022", "2023", "2024", "2025", "2026"];
const series = ["SMP", "SES", "LLA", "SVT"];
const types = ["Examen officiel", "Texte modèle"] as const;

// Seuls les documents réellement vérifiés et ajoutés seront affichés ici.
const exams: Exam[] = [];

export default function BaccalaureatPage() {
  const [year, setYear] = useState("");
  const [seriesValue, setSeriesValue] = useState("");
  const [type, setType] = useState("");

  const filtered = useMemo(() => exams.filter((exam) =>
    (!year || exam.year === year) &&
    (!seriesValue || exam.series === seriesValue) &&
    (!type || exam.type === type)
  ), [year, seriesValue, type]);

  const reset = () => {
    setYear(""); setSeriesValue(""); setType("");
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
        <p>Retrouvez les anciens examens NS4 selon la série, l’année et le type d’examen.</p>
        <div className="bac-hero-tags"><span>2020–2026</span><span>Examens passés</span><span>Examens NS4</span></div>
      </section>

      <section className="bac-search-panel">
        <div className="bac-panel-heading"><div><p className="eyebrow">RECHERCHE DOCUMENTAIRE</p><h2>Filtrer les anciens examens</h2></div><button type="button" className="bac-reset" onClick={reset}>Réinitialiser</button></div>
        <div className="bac-filters">
          <label>Série<select value={seriesValue} onChange={e => setSeriesValue(e.target.value)}><option value="">Choisir une série</option>{series.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Année<select value={year} onChange={e => setYear(e.target.value)}><option value="">Choisir une année</option>{years.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Examen<select value={type} onChange={e => setType(e.target.value)}><option value="">Choisir un examen</option>{types.map(v => <option key={v}>{v}</option>)}</select></label>
        </div>
      </section>

      <section className="bac-results">
        <div className="bac-results-heading"><div><p className="eyebrow">BIBLIOTHÈQUE D’EXAMENS</p><h2>Documents disponibles</h2></div><span>{filtered.length} document(s)</span></div>
        {filtered.length ? <div className="bac-document-grid">{filtered.map(exam => <article className="bac-document" key={exam.id}><span className="bac-doc-type">{exam.type}</span><h3>{exam.title}</h3><p>{exam.subject} · Série {exam.series}</p><small>{exam.year} · {exam.session}</small><a href={exam.url} target="_blank" rel="noreferrer">Consulter le document ↗</a></article>)}</div> :
          <div className="bac-empty"><span className="bac-empty-icon">▤</span><h3>Aucun ancien examen ajouté pour le moment</h3><p>Les anciens examens NS4 vérifiés apparaîtront ici selon la série, l’année et le type d’examen.</p></div>}
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Apprendre • Chercher • Comprendre • Innover</span></footer>
    </main>
  );
}
