import Link from "next/link";
import { LibraryLogo, AILogo } from "@/components/Logos";

const spaces = [
  ["SYNORA Bibliothèque","Une bibliothèque numérique pour rechercher des livres, des articles et des ressources documentaires.", "/bibliotheque"],
  ["SYNORA AI","Un assistant d’orientation et de compréhension pour accompagner l’apprentissage et la recherche.", "/ai"],
  ["SYNORA HÉRITAGE LITTÉRAIRE","Des collections consacrées aux œuvres haïtiennes, aux travaux scientifiques et aux textes juridiques.", "/eritaj-litere"],
  ["SYNORA TCHALA","Un espace de consultation des archives d’examens des entités de l’Université d’État d’Haïti.", "/tchala-ueh"],
  ["SYNORA BACCALAURÉAT","Des archives de sujets et de ressources de préparation aux examens du Baccalauréat haïtien.", "/baccalaureat"]
] as const;

export default function AboutPage() {
  return <main className="shell section-shell">
    <header className="topbar">
      <Link className="brand" href="/"><span className="brand-mark"><LibraryLogo size={40}/></span><span>SYNORA <b>DIGITAL</b><small>APPRENDRE · CHERCHER · COMPRENDRE · INNOVER</small></span></Link>
      <Link className="arrow" href="/">← Retour à l’accueil</Link>
    </header>
    <section className="hero">
      <p className="eyebrow">QUI SOMMES-NOUS ?</p>
      <h1>Le savoir au service<br/><em>du progrès.</em></h1>
      <p className="intro">SYNORA DIGITAL est une initiative éducative haïtienne portée par le projet SYNORA TECH. Elle rassemble des espaces numériques complémentaires pour faciliter l’accès à la documentation, soutenir l’apprentissage, valoriser les ressources haïtiennes et encourager la recherche.</p>
    </section>
    <section className="catalog-panel synora-about-intro">
      <div className="synora-about-brand"><LibraryLogo size={58}/><div><span className="eyebrow">NOTRE MISSION</span><h2>Une plateforme, plusieurs chemins vers la connaissance.</h2></div></div>
      <p>Notre ambition est de contribuer à un environnement où les apprenants, les étudiants, les enseignants et les chercheurs peuvent trouver des ressources utiles, consulter des archives et développer leurs compétences.</p>
      <p>SYNORA DIGITAL est un projet en développement continu. Les contenus sont affichés selon leur disponibilité, leur niveau de vérification et les conditions de droits applicables.</p>
    </section>
    <div className="home-section-title"><div><p className="eyebrow">NOS CINQ ESPACES</p><h2>Un écosystème éducatif intégré</h2></div></div>
    <section className="modules synora-about-grid">
      {spaces.map(([title,description,href],i)=><article className="module" key={href}>
        <div className="synora-about-number">0{i+1}</div><h2>{title}</h2><p>{description}</p><Link className="arrow" href={href}>Découvrir cet espace ↗</Link>
      </article>)}
    </section>
    <section className="home-note"><span className="note-icon">✦</span><div><b>Une initiative haïtienne tournée vers l’avenir.</b><p>Apprendre · Chercher · Comprendre · Innover.</p></div></section>
  </main>;
}
