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
  // Les 129 liens ExamHaiti doivent être accessibles depuis chacune des quatre séries.
  if (sourceStatus.toLowerCase().includes("examhaiti")) return seriesOptions;

  const raw = (resource.series_raw ?? "").toUpperCase();
  const matched = seriesOptions.filter((series) =>
    new RegExp(`(^|[^A-Z])${series}([^A-Z]|$)`).test(raw.replace(/[,/_-]+/g, " "))
  );
  return matched;
}

export default function BaccalaureatPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [year, setYear] = useState("");
  const [seriesValue, setSeriesValue] = useState("");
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

  const types = useMemo(() =>
    [...new Set(resources.map((resource) => resource.type))].sort(),
  [resources]);

  const filtered = useMemo(() => resources.filter((resource) =>
    (!year || resource.year === year) &&
    (!seriesValue || resource.series.includes(seriesValue)) &&
    (!type || resource.type === type)
  ), [resources, year, seriesValue, type]);

  const reset = () => {
    setYear("");
    setSeriesValue("");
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
        <p>Retrouvez les anciens examens NS4 selon la série, l’année et le type de document.</p>
        <div className="bac-hero-tags"><span>Archives NS4</span><span>Examens passés</span><span>Accès aux sources</span></div>
      </section>

      <section className="bac-search-panel">
        <div className="bac-panel-heading"><div><p className="eyebrow">RECHERCHE DOCUMENTAIRE</p><h2>Filtrer les documents</h2></div><button type="button" className="bac-reset" onClick={reset}>Réinitialiser</button></div>
        <div className="bac-filters">
          <label>Série<select value={seriesValue} onChange={e => setSeriesValue(e.target.value)}><option value="">Choisir une série</option>{seriesOptions.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Année<select value={year} onChange={e => setYear(e.target.value)}><option value="">Choisir une année</option>{years.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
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
