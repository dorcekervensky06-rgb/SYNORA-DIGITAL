"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";
import { createClient } from "@/lib/supabase/client";

type Resource = {
  id: number;
  year: string;
  series: string[];
  type: string;
  title: string;
  subject: string | null;
  format: string | null;
  url: string;
  verification: string;
};

const seriesOptions = ["SMP", "SES", "LLA", "SVT"];

function getSeriesForResource(resource: {
  series_raw: string | null;
  source_verification_status: string | null;
}): string[] {
  const sourceStatus = resource.source_verification_status ?? "";
  if (sourceStatus.toLowerCase().includes("examhaiti")) return seriesOptions;

  const raw = (resource.series_raw ?? "").toUpperCase().replace(/[,/_-]+/g, " ");
  return seriesOptions.filter((series) =>
    new RegExp(`(^|[^A-Z])${series}([^A-Z]|$)`).test(raw)
  );
}

export default function BaccalaureatPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [year, setYear] = useState("");
  const [seriesValue, setSeriesValue] = useState("");
  const [subject, setSubject] = useState("");
  const [type, setType] = useState("");

  useEffect(() => {
    let active = true;

    async function loadResources() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("baccalaureat_resources")
          .select("source_document_id, title, subject, exam_year_text, series_raw, exam_type_raw, file_format, access_url, source_verification_status, verification_status")
          .eq("is_published", true)
          .order("exam_year_text", { ascending: false });

        if (error) throw error;
        if (!active) return;

        setResources((data ?? []).map((row) => ({
          id: row.source_document_id,
          year: row.exam_year_text || "Année non précisée",
          series: getSeriesForResource(row),
          type: row.exam_type_raw || "Type non précisé",
          title: row.title,
          subject: row.subject,
          format: row.file_format,
          url: row.access_url,
          verification: row.verification_status,
        })));
        setLoadError("");
      } catch {
        if (active) setLoadError("Impossible de charger les documents pour le moment. Veuillez réessayer plus tard.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadResources();
    return () => { active = false; };
  }, []);

  const years = useMemo(() =>
    [...new Set(resources.map((resource) => resource.year).filter((value) => value !== "Année non précisée"))]
      .sort((a, b) => b.localeCompare(a, "fr", { numeric: true })),
  [resources]);

  const subjects = useMemo(() => {
    const available = resources.filter((resource) =>
      (!seriesValue || resource.series.includes(seriesValue)) &&
      (!year || resource.year === year)
    );
    return [...new Set(available.map((resource) => resource.subject?.trim()).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "fr"));
  }, [resources, seriesValue, year]);

  const types = useMemo(() =>
    [...new Set(resources.map((resource) => resource.type))].sort(),
  [resources]);

  const stats = useMemo(() => ({
    total: resources.length,
    bySeries: seriesOptions.map((series) => ({
      series,
      count: resources.filter((resource) => resource.series.includes(series)).length,
    })),
    subjects: new Set(resources.map((resource) => resource.subject).filter(Boolean)).size,
    years: new Set(resources.map((resource) => resource.year).filter((value) => value !== "Année non précisée")).size,
  }), [resources]);

  const filtered = useMemo(() => resources.filter((resource) =>
    (!year || resource.year === year) &&
    (!seriesValue || resource.series.includes(seriesValue)) &&
    (!subject || resource.subject?.trim() === subject) &&
    (!type || resource.type === type)
  ), [resources, year, seriesValue, subject, type]);

  const reset = () => {
    setYear("");
    setSeriesValue("");
    setSubject("");
    setType("");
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
        <p>Retrouvez les anciens examens NS4 selon la série, l’année, la matière et le type de document.</p>
        <div className="bac-hero-tags"><span>Archives NS4</span><span>Examens passés</span><span>Accès aux sources</span></div>
      </section>

      <section className="bac-results" aria-label="Statistiques du catalogue">
        <div className="bac-results-heading"><div><p className="eyebrow">APERÇU DU CATALOGUE</p><h2>Statistiques des documents publiés</h2></div></div>
        <div className="bac-document-grid">
          <article className="bac-document"><span className="bac-doc-type">Total</span><h3>{loading ? "…" : stats.total}</h3><p>Document(s) accessible(s)</p></article>
          <article className="bac-document"><span className="bac-doc-type">Années</span><h3>{loading ? "…" : stats.years}</h3><p>Années représentées</p></article>
          <article className="bac-document"><span className="bac-doc-type">Matières</span><h3>{loading ? "…" : stats.subjects}</h3><p>Matières représentées</p></article>
          {stats.bySeries.map((item) => <article className="bac-document" key={item.series}><span className="bac-doc-type">Série</span><h3>{loading ? "…" : item.count}</h3><p>{item.series}</p></article>)}
        </div>
      </section>

      <section className="bac-search-panel">
        <div className="bac-panel-heading"><div><p className="eyebrow">RECHERCHE DOCUMENTAIRE</p><h2>Filtrer les documents</h2></div><button type="button" className="bac-reset" onClick={reset}>Réinitialiser</button></div>
        <div className="bac-filters">
          <label>Série<select value={seriesValue} onChange={e => { setSeriesValue(e.target.value); setSubject(""); }}><option value="">Choisir une série</option>{seriesOptions.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Année<select value={year} onChange={e => { setYear(e.target.value); setSubject(""); }}><option value="">Choisir une année</option>{years.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
          <label>Matière<select value={subject} onChange={e => setSubject(e.target.value)}><option value="">Choisir une matière</option>{subjects.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
          <label>Examen<select value={type} onChange={e => setType(e.target.value)}><option value="">Choisir un examen</option>{types.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
        </div>
      </section>

      <section className="bac-results">
        <div className="bac-results-heading"><div><p className="eyebrow">BIBLIOTHÈQUE D’EXAMENS</p><h2>Documents disponibles</h2></div><span>{loading ? "…" : filtered.length} document(s)</span></div>
        {loading ? <div className="bac-empty"><h3>Chargement des documents…</h3></div> :
          loadError ? <div className="bac-empty"><h3>Catalogue momentanément indisponible</h3><p>{loadError}</p></div> :
          filtered.length ? <div className="bac-document-grid">{filtered.map(resource => <article className="bac-document" key={resource.id}><span className="bac-doc-type">{resource.type}</span><h3>{resource.title}</h3><p>{resource.subject ? resource.subject + " · " : ""}{resource.series.length ? resource.series.join(" · ") : "Série non précisée"}</p><small>{resource.year}{resource.format ? " · " + resource.format : ""}</small><a href={resource.url} target="_blank" rel="noreferrer">Consulter le document ↗</a></article>)}</div> :
          <div className="bac-empty"><span className="bac-empty-icon">▤</span><h3>Aucun document publié pour le moment</h3><p>Les documents apparaîtront ici lorsqu’ils seront rendus disponibles dans le catalogue.</p></div>}
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Apprendre • Chercher • Comprendre • Innover</span></footer>
    </main>
  );
}
