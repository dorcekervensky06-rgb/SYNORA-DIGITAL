"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";
import CatalogueStatus from "@/components/CatalogueStatus";
import { createClient } from "@/lib/supabase/client";
import { createClient as createSupabaseAnonClient } from "@supabase/supabase-js";

type Resource = {
  id: string;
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

export default function BaccalaureatPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [yearOptions, setYearOptions] = useState<string[]>([]);
  const [year, setYear] = useState("");
  const [seriesValue, setSeriesValue] = useState("");
  const [subject, setSubject] = useState("");
  const [type, setType] = useState("");

  useEffect(() => {
    let active = true;

    async function loadResources() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (!url || !anonKey) throw new Error("Configuration Supabase manquante.");
        const publicClient = createSupabaseAnonClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false }
        });
        const { data: publicData, error } = await publicClient
          .from("baccalaureat_public_catalog")
          .select("id,original_document_id,title,subject,exam_year,series,exam_type,file_format,verification_status")
          .not("subject", "ilike", "%NS3%")
          .order("exam_year", { ascending: false });
        if (error) throw error;
        let memberLinks: { id: string; access_url: string }[] = [];
        if (user) {
          const { data: links, error: linksError } = await supabase
            .from("baccalaureat_member_catalog")
            .select("id,access_url");
          if (linksError) throw linksError;
          memberLinks = (links ?? []) as unknown as { id: string; access_url: string }[];
        }
        const linkMap = new Map<string, string>(memberLinks.map(item => [item.id, item.access_url] as [string, string]));
        const publicRows = (publicData ?? []) as unknown as {
          id: string; original_document_id: number; title: string; subject: string | null;
          exam_year: number; series: string | null; exam_type: string | null;
          file_format: string | null; verification_status: string;
        }[];
        const data = publicRows.map(item => ({ ...item, access_url: linkMap.get(item.id) ?? "" }));

        setYearOptions([...new Set((data ?? []).map((row) => String(row.exam_year)))].sort((a, b) => Number(b) - Number(a)));
        setResources((data ?? []).map((row) => ({
          id: `${row.original_document_id}-${row.series}`,
          year: String(row.exam_year),
          series: row.series ? [row.series] : [],
          type: row.exam_type || "Type non précisé",
          title: row.title,
          subject: row.subject,
          format: row.file_format,
          url: row.access_url || "",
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

      <CatalogueStatus module="baccalaureat" />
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
          <label>Série<select value={seriesValue} disabled={loading || resources.length === 0} onChange={e => { setSeriesValue(e.target.value); setSubject(""); }}><option value="">Choisir une série</option>{seriesOptions.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Année<select value={year} disabled={loading || resources.length === 0} onChange={e => { setYear(e.target.value); setSubject(""); }}><option value="">Choisir une année</option>{yearOptions.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
          <label>Matière<select value={subject} disabled={loading || resources.length === 0} onChange={e => setSubject(e.target.value)}><option value="">Choisir une matière</option>{subjects.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
          <label>Examen<select value={type} disabled={loading || resources.length === 0} onChange={e => setType(e.target.value)}><option value="">Choisir un examen</option>{types.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
        </div>
        {!loading && resources.length === 0 && <p className="bac-filter-hint">Les filtres seront activés dès la publication des premiers examens.</p>}
      </section>

      <section className="bac-results">
        <div className="bac-results-heading"><div><p className="eyebrow">BIBLIOTHÈQUE D’EXAMENS</p><h2>Documents disponibles</h2></div><span>{loading ? "…" : filtered.length} document(s)</span></div>
        {loading ? <div className="bac-empty"><h3>Chargement des documents…</h3></div> :
          loadError ? <div className="bac-empty"><h3>Catalogue momentanément indisponible</h3><p>{loadError}</p></div> :
          filtered.length ? <div className="bac-document-grid">{filtered.map(resource => <article className="bac-document" key={resource.id}><span className="bac-doc-type">{resource.type}</span><h3>{resource.title}</h3><p>{resource.subject ? resource.subject + " · " : ""}{resource.series.length ? resource.series.join(" · ") : "Série non précisée"}</p><small>{resource.year}{resource.format ? " · " + resource.format : ""}</small>{resource.url ? <Link className="pwa-install-button" href={`/lecteur-document?url=${encodeURIComponent(resource.url)}&title=${encodeURIComponent(resource.title)}&retour=${encodeURIComponent("/baccalaureat")}`}>Ouvrir sur SYNORA ↗</Link> : <button type="button" disabled aria-disabled="true" title="Le fichier doit être vérifié avant son ouverture." style={{ opacity: 0.58, cursor: "not-allowed" }}>Ouvrir sur SYNORA · Vérification en cours</button>}</article>)}</div> :
          <div className="bac-empty"><span className="bac-empty-icon">▤</span><h3>Aucun document publié pour le moment</h3><p>Aucun examen n’est actuellement publié. Les documents validés apparaîtront ici dès leur publication dans le catalogue.</p></div>}
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Apprendre • Chercher • Comprendre • Innover</span></footer>
    </main>
  );
}
