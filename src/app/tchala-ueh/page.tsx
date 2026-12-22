"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";
import CatalogueStatus from "@/components/CatalogueStatus";
import { createClient } from "@/lib/supabase/client";
import { createClient as createSupabaseAnonClient } from "@supabase/supabase-js";

type Exam = {
  id: string; institution_name: string; institution_code: string | null;
  subject_name: string | null; title: string; exam_years: number[] | null;
  year_label: string | null; source_name: string; access_url: string;
  verification_status: string; rights_status: string;
  tchala_ueh_exam_entities?: { institution_code: string; institution_name: string }[] | null;
};
type Section = { name: string; subjects: string[] };
type Entity = { name: string; code: string; codes?: string[]; sections?: Section[]; subjects?: string[] };

const entities: Entity[] = [
  { name: "FASCH", code: "FASCH", subjects: ["Dissertation", "Mathématiques", "Culture générale"] },
  { name: "FDSE", code: "FDSE", codes: ["FDSEINAGHEI"], subjects: ["Mathématiques", "Culture générale (C.G.)", "Français", "Dissertation"] },
  { name: "FLA", code: "FLA", subjects: ["Culture générale", "Anglais", "Espagnol", "Créole haïtien", "Français"] },
  { name: "FE", code: "FE", subjects: ["Culture générale", "Rédaction", "Compréhension de texte"] },
  { name: "CTPEA", code: "CTPEA", subjects: ["Culture générale", "Français", "Anglais", "Espagnol", "Mathématiques"] },
  { name: "ENS", code: "ENS", sections: [
    { name: "Département Langues vivantes", subjects: ["Anglais", "Espagnol", "Maîtrise du français"] },
    { name: "Département Philosophie", subjects: ["Grands courants philosophiques", "Auteurs classiques"] },
    { name: "Département Lettres", subjects: ["Littérature française et haïtienne", "Grammaire", "Dissertation littéraire"] },
    { name: "Département Sciences sociales", subjects: ["Histoire d’Haïti et générale", "Géographie", "Notions d’économie et de société"] },
    { name: "Département Chimie / Sciences naturelles", subjects: ["Chimie", "Biologie animale et végétale", "Géologie"] },
    { name: "Département Mathématiques / Physique", subjects: ["Algèbre", "Analyse", "Géométrie", "Physique"] }
  ]},
  { name: "IERAH-ISERSS", code: "IERAH", codes: ["ENS/IERAH"], subjects: ["Culture générale", "Français", "Créole", "Mathématiques"] },
  { name: "INAGHEI", code: "INAGHEI", codes: ["FDSEINAGHEI"], subjects: ["Dissertation", "Culture générale (C.G.)", "Mathématiques"] },
  { name: "FMP", code: "FMP", subjects: ["Français", "Physique", "Chimie", "Biologie", "Anatomie et physiologie"] },
  { name: "FO", code: "FO", subjects: ["Français et connaissances générales", "Culture générale (C.G.)", "Physique et chimie", "Biologie et physiologie"] },
  { name: "FAMP", code: "FAMP", subjects: ["Français", "Physique", "Mathématiques", "Chimie générale et organique", "Biologie animale et végétale"] },
  { name: "FDS", code: "FDS", subjects: ["Mathématiques", "Physique", "Chimie", "Topographie", "Français"] },
  { name: "ENST", code: "ENST", subjects: ["Connaissances générales", "Espagnol", "Français", "Mathématiques"] },
  { name: "CHCL", code: "CHCL", subjects: ["Biologie", "Chimie", "Français", "Mathématiques", "Physique", "Examens complets"] },
  { name: "Examens d’État – infirmières", code: "EXAMENSDTATINFIRMIRES", subjects: ["Soins infirmiers"] },
  { name: "Sciences infirmières", code: "SCIENCESINFIRMIRES", subjects: ["Sciences infirmières"] },
  { name: "UEH – ressources transversales", code: "UEH", subjects: ["Culture générale", "Histoire", "Géographie", "Français", "Anglais", "Mathématiques"] },
  { name: "UNDH – FMSS", code: "UNDH-FMSS", subjects: ["Médecine", "Sciences de la santé"] },
  { name: "Université Quisqueya", code: "UNIQ", subjects: ["Concours", "Culture générale"] }
];

export default function TchalaUEHPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [entityName, setEntityName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [subjectName, setSubjectName] = useState("");

  useEffect(() => {
    let active = true;
    async function loadExams() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (!url || !anonKey) throw new Error("Configuration Supabase manquante.");
        const publicClient = createSupabaseAnonClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false }
        });
        const { data, error } = await publicClient
          .from("tchala_ueh_public_catalog")
          .select("id,institution_name,institution_code,subject_name,title,exam_years,year_label,source_name,verification_status,rights_status,tchala_ueh_exam_entities")
          .order("institution_name", { ascending: true })
          .order("subject_name", { ascending: true })
          .order("title", { ascending: true });
        if (error) throw error;
        let memberLinks: { id: string; access_url: string }[] = [];
        if (user) {
          const { data: links, error: linksError } = await supabase
            .from("tchala_ueh_member_catalog")
            .select("id,access_url");
          if (linksError) throw linksError;
          memberLinks = (links ?? []) as unknown as { id: string; access_url: string }[];
        }
        const linkMap = new Map<string, string>(memberLinks.map(item => [item.id, item.access_url] as [string, string]));
        const publicRows = (data ?? []) as unknown as Record<string, any>[];
        if (active) setExams(publicRows.map(item => ({
          ...item,
          access_url: linkMap.get(item.id) ?? ""
        })) as Exam[]);
      } catch {
        if (active) setLoadError("Impossible de charger les anciens examens. Vérifiez la connexion à la base de données.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadExams();
    return () => { active = false; };
  }, []);

  const entity = entities.find((item) => item.name === entityName);
  const section = entity?.sections?.find((item) => item.name === sectionName);
  const entityCodes = entity ? [entity.code, ...(entity.codes ?? [])] : [];
  const databaseSubjects = entity ? exams
    .filter((exam) => {
      const linked = exam.tchala_ueh_exam_entities?.map((item) => item.institution_code) ?? [];
      return entityCodes.some((code) => code === exam.institution_code || linked.includes(code)) || linked.includes(entity.code);
    })
    .map((exam) => exam.subject_name)
    .filter((subject): subject is string => Boolean(subject)) : [];
  const subjects = entity?.code === "FDSE"
    ? (entity.subjects ?? [])
    : [...new Set([...(section?.subjects ?? entity?.subjects ?? []), ...databaseSubjects])];
  const selectedExams = useMemo(() => {
    if (!entity || !subjectName) return [];
    const codes = [entity.code, ...(entity.codes ?? [])];
    return exams.filter((exam) => {
      const linked = exam.tchala_ueh_exam_entities?.map((item) => item.institution_code) ?? [];
      const belongs = codes.some((code) => code === exam.institution_code || linked.includes(code)) || linked.includes(entity.code);
      return belongs && (exam.subject_name === subjectName || (entity.code === "FDSE" && exam.subject_name === "Examens complets"));
    });
  }, [entity, subjectName, exams]);

  function chooseEntity(name: string) { setEntityName(name); setSectionName(""); setSubjectName(""); }
  function resetCatalog() { setEntityName(""); setSectionName(""); setSubjectName(""); }

  return (
    <main className="shell section-shell tchala-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>SYNORA TCHALA · ARCHIVES D’EXAMENS</small></span>
        </Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}><AuthActions /><Link className="back-link" href="/">← Accueil</Link></div>
      </header>
      <section className="tchala-hero">
        <p className="eyebrow">SYNORA · SYNORA TCHALA</p>
        <h1>Retrouvez les <em>examens passés.</em></h1>
        <p>Choisissez une entité, puis le département ou la filière lorsqu’il y en a un, et enfin la matière pour consulter les anciens sujets disponibles.</p>
        <div className="tchala-rule">ENTITÉ <span>›</span> DÉPARTEMENT / FILIÈRE <span>›</span> MATIÈRE <span>›</span> ANCIENS EXAMENS</div>
      </section>
      <CatalogueStatus module="tchala" />
      <section className="tchala-panel" aria-label="Catalogue des entités">
        <div className="tchala-heading">
          <div><span className="eyebrow">ÉTAPE 1</span><h2>Choisissez une entité de l’UEH</h2></div>
          {entity && <button className="tchala-reset" type="button" onClick={resetCatalog}>Réinitialiser</button>}
        </div>
        <div className="tchala-entities">
          {entities.map((item) => {
            const codes = [item.code, ...(item.codes ?? [])];
            const count = exams.filter((exam) => {
              const linked = exam.tchala_ueh_exam_entities?.map((row) => row.institution_code) ?? [];
              return codes.some((code) => code === exam.institution_code || linked.includes(code)) || linked.includes(item.code);
            }).length;
            return <button key={item.name} type="button" className={entityName === item.name ? "tchala-choice selected" : "tchala-choice"} onClick={() => chooseEntity(item.name)}>
              <strong>{item.name}</strong><span>{loading ? "Chargement…" : count + " examen" + (count > 1 ? "s" : "") + " disponible" + (count > 1 ? "s" : "")}</span>
            </button>;
          })}
        </div>
      </section>
      {entity && <section className="tchala-panel" aria-live="polite">
        {entity.sections ? <>
          <div className="tchala-heading"><div><span className="eyebrow">ÉTAPE 2</span><h2>{entity.name} — Choisissez un département ou une filière</h2></div></div>
          <div className="tchala-options">{entity.sections.map((item) => <button key={item.name} type="button" className={sectionName === item.name ? "tchala-option selected" : "tchala-option"} onClick={() => { setSectionName(item.name); setSubjectName(""); }}>{item.name}<span>›</span></button>)}</div>
        </> : <div className="tchala-heading"><div><span className="eyebrow">MATIÈRES</span><h2>{entity.name} — Choisissez une matière</h2></div></div>}
        {(!entity.sections || section) && <div className="tchala-subject-area">
          <div className="tchala-heading"><div><span className="eyebrow">{entity.sections ? "ÉTAPE 3" : "ÉTAPE 2"}</span><h2>{section ? section.name : "Matières du concours"}</h2></div></div>
          <div className="tchala-subjects">{subjects.map((subject) => {
            const codes = [entity.code, ...(entity.codes ?? [])];
            const count = exams.filter((exam) => {
              const linked = exam.tchala_ueh_exam_entities?.map((row) => row.institution_code) ?? [];
              const belongs = codes.some((code) => code === exam.institution_code || linked.includes(code)) || linked.includes(entity.code);
              return belongs && (exam.subject_name === subject || (entity.code === "FDSE" && exam.subject_name === "Examens complets"));
            }).length;
            return <button key={subject} type="button" className={subjectName === subject ? "tchala-subject selected" : "tchala-subject"} onClick={() => setSubjectName(subject)}>
              <span>{subject}</span><b>{count} examen{count > 1 ? "s" : ""} · Voir →</b>
            </button>;
          })}</div>
        </div>}
      </section>}
      {subjectName && <section className="tchala-panel tchala-archive" aria-live="polite">
        <span className="eyebrow">ANCIENS EXAMENS · BASE SYNORA</span><h2>{subjectName}</h2>
        {loading ? <p>Chargement des examens…</p> : loadError ? <p role="alert">{loadError}</p> : selectedExams.length === 0 ? <div className="tchala-empty">
          <span aria-hidden="true">▤</span><strong>Aucun examen vérifié et publié dans cette rubrique pour le moment.</strong>
          <p>Les sujets apparaîtront ici après vérification et publication dans le catalogue SYNORA.</p>
        </div> : <div className="tchala-options">{selectedExams.map((exam) => <article className="tchala-option" key={exam.id}>
          <strong>{exam.title}</strong>
          <span>{exam.year_label || (exam.exam_years?.length ? exam.exam_years.join(", ") : "Année non précisée")} · {exam.source_name}</span>
          {exam.rights_status === "open" && (exam.access_url || (exam as Exam & { source_url?: string }).source_url) && <Link href={`/lecteur-document?url=${encodeURIComponent(exam.access_url || (exam as Exam & { source_url?: string }).source_url || "")}&title=${encodeURIComponent(exam.title)}&retour=${encodeURIComponent("/tchala-ueh")}`}>Ouvrir dans le lecteur SYNORA →</Link>}
          {exam.rights_status !== "open" && <button type="button" disabled aria-disabled="true" title="Le fichier reste bloqué jusqu’à la vérification de la source et des droits." style={{ opacity: 0.58, cursor: "not-allowed" }}>Ouvrir sur SYNORA · Vérification en cours</button>}
        </article>)}</div>}
      </section>}
      {loadError && <p className="tchala-footnote" role="alert">{loadError}</p>}
      <p className="tchala-footnote">SYNORA TCHALA est un catalogue d’anciens examens uniquement. Aucun cours ni leçon n’est proposé. Les fiches publiées proviennent de la base SYNORA. L’accès aux fichiers est activé après vérification des droits.</p>
    </main>
  );
}
