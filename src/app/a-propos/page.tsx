import Link from "next/link";
import { LibraryLogo, AILogo } from "@/components/Logos";

export default function AboutPage() {
  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark"><LibraryLogo size={40}/></span><span>SYNORA <b>DIGITAL</b><small>APPRENDRE · CHERCHER · COMPRENDRE · INNOVER</small></span></Link>
        <Link className="arrow" href="/">← Retour à l'accueil</Link>
      </header>
      <section className="hero">
        <p className="eyebrow">À PROPOS</p>
        <h1>Le savoir au service<br/><em>du progrès.</em></h1>
        <p className="intro">SYNORA DIGITAL est une initiative éducative haïtienne qui réunit des ressources documentaires et des outils d'intelligence artificielle pour soutenir l'apprentissage, la recherche et l'innovation.</p>
      </section>
      <section className="modules">
        <article className="module library-module"><div className="module-logo"><LibraryLogo size={66}/></div><h2>SYNORA Bibliothèque</h2><p>Un espace pour découvrir des références, explorer des sujets et accéder aux ressources selon leurs conditions de consultation.</p><Link className="arrow" href="/bibliotheque">Explorer la bibliothèque ↗</Link></article>
        <article className="module ai-module"><div className="module-logo"><AILogo size={66}/></div><h2>SYNORA AI</h2><p>Un assistant numérique pour poser des questions, clarifier des notions et accompagner les travaux d'étude et de recherche.</p><Link className="arrow" href="/ai">Découvrir SYNORA AI ↗</Link></article>
      </section>
      <section className="home-note"><span className="note-icon">✦</span><div><b>Notre ambition</b><p>Contribuer à une Haïti où la connaissance est plus accessible et où chaque apprenant peut chercher, comprendre et créer.</p></div></section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti</footer>
    </main>
  );
}
