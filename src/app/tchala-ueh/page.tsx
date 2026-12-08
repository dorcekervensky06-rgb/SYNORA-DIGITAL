"use client";

import { useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";

type Section = { name: string; subjects: string[] };
type Entity = { name: string; sections?: Section[]; subjects?: string[] };

const entities: Entity[] = [
  { name: "FASCH", subjects: ["Dissertation", "Mathématiques", "Culture générale"] },
  { name: "FDSE", sections: [
    { name: "Sciences juridiques", subjects: ["Français", "Culture générale", "Dissertation"] },
    { name: "Sciences économiques", subjects: ["Mathématiques", "Français", "Culture générale"] }
  ]},
  { name: "FLA", subjects: ["Culture générale", "Anglais", "Espagnol", "Créole haïtien", "Français"] },
  { name: "FE", subjects: ["Culture générale", "Rédaction", "Compréhension de texte"] },
  { name: "CTPEA", subjects: ["Culture générale", "Français", "Anglais", "Espagnol", "Mathématiques"] },
  { name: "ENS", sections: [
    { name: "Département Langues vivantes", subjects: ["Anglais", "Espagnol", "Maîtrise du français"] },
    { name: "Département Philosophie", subjects: ["Grands courants philosophiques", "Auteurs classiques"] },
    { name: "Département Lettres", subjects: ["Littérature française et haïtienne", "Grammaire", "Dissertation littéraire"] },
    { name: "Département Sciences sociales", subjects: ["Histoire d’Haïti et générale", "Géographie", "Notions d’économie et de société"] },
    { name: "Département Chimie / Sciences naturelles", subjects: ["Chimie", "Biologie animale et végétale", "Géologie"] },
    { name: "Département Mathématiques / Physique", subjects: ["Algèbre", "Analyse", "Géométrie", "Physique"] }
  ]},
  { name: "IERAH-ISERSS", subjects: ["Culture générale adaptée au département (patrimoine, etc.)", "Français", "Créole", "Mathématiques"] },
  { name: "INAGHEI", subjects: ["Dissertation", "Culture générale", "Mathématiques"] },
  { name: "FMP", subjects: ["Français (compréhension et culture générale)", "Physique", "Chimie", "Biologie", "Anatomie et physiologie"] },
  { name: "FO", subjects: ["Français et connaissances générales", "Physique et chimie", "Biologie et physiologie"] },
  { name: "FAMP", subjects: ["Français", "Physique", "Mathématiques", "Chimie générale et organique", "Biologie animale et végétale"] },
  { name: "FDS", sections: [
    { name: "Topographie", subjects: ["Mathématiques", "Compréhension"] },
    { name: "Génie et Licence en Chimie", subjects: ["Sciences physiques", "Chimie", "Compréhension de texte (français)"] }
  ]},
  { name: "ENST", subjects: ["Connaissances générales", "Espagnol", "Français", "Mathématiques"] }
];

export default function TchalaUEHPage() {
  const [entityName, setEntityName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [subjectName, setSubjectName] = useState("");

  const entity = entities.find((item) => item.name === entityName);
  const section = entity?.sections?.find((item) => item.name === sectionName);
  const subjects = section?.subjects ?? entity?.subjects ?? [];

  function chooseEntity(name: string) {
    setEntityName(name);
    setSectionName("");
    setSubjectName("");
  }

  function chooseSection(name: string) {
    setSectionName(name);
    setSubjectName("");
  }

  function resetCatalog() {
    setEntityName("");
    setSectionName("");
    setSubjectName("");
  }

  return (
    <main className="shell section-shell tchala-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>SYNORA SYNORA TCHALA · ARCHIVES D’EXAMENS</small></span>
        </Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}><AuthActions /><Link className="back-link" href="/">← Accueil</Link></div>
      </header>

      <section className="tchala-hero">
        <p className="eyebrow">SYNORA · SYNORA TCHALA</p>
        <h1>Retrouvez les <em>examens passés.</em></h1>
        <p>Choisissez une entité, puis le département ou la filière lorsqu’il y en a un, et enfin la matière pour consulter les anciens sujets disponibles.</p>
        <div className="tchala-rule">ENTITÉ <span>›</span> DÉPARTEMENT / FILIÈRE <span>›</span> MATIÈRE <span>›</span> ANCIENS EXAMENS</div>
      </section>

      <section className="tchala-panel" aria-label="Catalogue des entités">
        <div className="tchala-heading">
          <div><span className="eyebrow">ÉTAPE 1</span><h2>Choisissez une entité de l’UEH</h2></div>
          {entity && <button className="tchala-reset" type="button" onClick={resetCatalog}>Réinitialiser</button>}
        </div>
        <div className="tchala-entities">
          {entities.map((item) => (
            <button key={item.name} type="button" className={entityName === item.name ? "tchala-choice selected" : "tchala-choice"} onClick={() => chooseEntity(item.name)}>
              <strong>{item.name}</strong>
              <span>{item.sections ? `${item.sections.length} départements / filières` : `${item.subjects?.length ?? 0} matières répertoriées`}</span>
            </button>
          ))}
        </div>
      </section>

      {entity && (
        <section className="tchala-panel" aria-live="polite">
          {entity.sections ? (
            <>
              <div className="tchala-heading"><div><span className="eyebrow">ÉTAPE 2</span><h2>{entity.name} — Choisissez un département ou une filière</h2></div></div>
              <div className="tchala-options">
                {entity.sections.map((item) => (
                  <button key={item.name} type="button" className={sectionName === item.name ? "tchala-option selected" : "tchala-option"} onClick={() => chooseSection(item.name)}>
                    {item.name}<span>›</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="tchala-heading"><div><span className="eyebrow">MATIÈRES</span><h2>{entity.name} — Choisissez une matière</h2></div></div>
          )}

          {(!entity.sections || section) && (
            <div className="tchala-subject-area">
              <div className="tchala-heading"><div><span className="eyebrow">{entity.sections ? "ÉTAPE 3" : "ÉTAPE 2"}</span><h2>{section ? section.name : "Matières du concours"}</h2></div></div>
              <div className="tchala-subjects">
                {subjects.map((subject) => (
                  <button key={subject} type="button" className={subjectName === subject ? "tchala-subject selected" : "tchala-subject"} onClick={() => setSubjectName(subject)}>
                    <span>{subject}</span><b>Voir les examens →</b>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {subjectName && (
        <section className="tchala-panel tchala-archive" aria-live="polite">
          <span className="eyebrow">ANCIENS EXAMENS</span>
          <h2>{subjectName}</h2>
          <div className="tchala-empty">
            <span aria-hidden="true">▤</span>
            <strong>Aucun ancien examen ajouté pour le moment.</strong>
            <p>Les documents de cette matière apparaîtront ici lorsqu’ils auront été collectés et vérifiés.</p>
          </div>
        </section>
      )}

      <p className="tchala-footnote">SYNORA TCHALA est un catalogue d’anciens examens uniquement. Aucun cours ni leçon n’est proposé. Les sigles des entités sont conservés tels qu’ils ont été transmis; certaines dénominations restent à confirmer.</p>
    </main>
  );
}
