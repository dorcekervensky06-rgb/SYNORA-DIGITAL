import Link from "next/link";
import { LibraryLogo, AILogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";

const modules = [
  { title: "SYNORA Bibliothèque", description: "Recherchez des livres, des articles scientifiques, des mémoires et des ressources documentaires.", href: "/bibliotheque", kind: "library", action: "Accéder à la bibliothèque", points: ["Recherche documentaire", "Ressources et notices", "Favoris et lecture"] },
  { title: "SYNORA ERITAJ LITERÈ", description: "Explorez les romans, œuvres littéraires, travaux scientifiques, articles, mémoires de licence et textes de loi.", href: "/eritaj-litere", kind: "heritage", action: "Explorer les collections", points: ["7 catégories documentaires", "Patrimoine littéraire et scientifique", "Consultation selon les droits"] },
  { title: "SYNORA AI", description: "Un assistant intelligent pour comprendre, analyser et avancer dans vos travaux académiques.", href: "/ai", kind: "ai", action: "Discuter avec SYNORA AI", points: ["Assistant conversationnel", "Aide à la recherche", "Compréhension et synthèse"] },
  { title: "SYNORA TCHALA", description: "Consultez les anciens examens des entités et départements de l’Université d’État d’Haïti.", href: "/tchala-ueh", kind: "tchala", action: "Consulter les anciens examens", points: ["Toutes les entités répertoriées", "Départements et matières", "Archives d’examens passés"] },
  { title: "SYNORA BACCALAURÉAT", description: "Retrouvez les anciens sujets du baccalauréat haïtien classés par année, matière, série et session.", href: "/baccalaureat", kind: "bac", action: "Consulter les examens", points: ["Archives 2020–2026", "Recherche par matière et série", "Examens officiels et corrections disponibles"] }
];

export default function HomePage() {
  return (
    <main className="shell home-shell">
      <header className="topbar home-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={44}/></span>
          <span>SYNORA <b>DIGITAL</b><small>APPRENDRE · CHERCHER · COMPRENDRE · INNOVER</small></span>
        </Link>
        <div className="home-user"><span className="launch-indicator"><i/> Plateforme en lancement</span><AuthActions /></div>
      </header>

      <nav className="home-nav" aria-label="Navigation principale">
        <Link className="active" href="/">Accueil</Link>
        <Link href="/bibliotheque">SYNORA Bibliothèque</Link>
        <Link href="/ai">SYNORA AI</Link>
        <Link href="/eritaj-litere">SYNORA ERITAJ LITERÈ</Link>
        <Link href="/tchala-ueh">SYNORA TCHALA</Link>
        <Link href="/baccalaureat">SYNORA BACCALAURÉAT</Link>
        <span aria-disabled="true">Mes documents <small>Bientôt</small></span>
        <span aria-disabled="true">Mon espace <small>Bientôt</small></span>
        <Link href="/a-propos">À propos</Link>
      </nav>

      <section className="hero home-hero home-hero-panel">
        <div className="home-hero-copy">
          <p className="eyebrow">LE SAVOIR À PORTÉE DE MAIN</p>
          <h1>Bienvenue sur<br/><em>SYNORA DIGITAL</em></h1>
          <p className="intro">Une plateforme éducative pour apprendre, explorer des ressources fiables et développer de nouvelles idées.</p>
          <form className="home-search" action="/bibliotheque">
            <span aria-hidden="true">⌕</span><input name="q" aria-label="Rechercher dans la bibliothèque" placeholder="Rechercher un livre, un auteur, un sujet..."/>
            <button type="submit">Rechercher</button>
          </form>
          <p className="home-hero-caption">Apprendre · Chercher · Comprendre · Innover</p>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
          <div className="hero-book"><div/><div/></div>
          <div className="hero-ai">IA</div>
          <span className="hero-star star-one">✦</span><span className="hero-star star-two">✧</span><span className="hero-star star-three">✦</span>
          <p>LA CONNAISSANCE<br/>À PORTÉE DE MAIN</p>
        </div>
      </section>

      <div className="home-section-title"><div><p className="eyebrow">NOS ESPACES</p><h2>Explorez l'univers SYNORA</h2></div><span>Des espaces complémentaires, une même ambition.</span></div>
      <section className="modules" aria-label="Modules SYNORA">
        {modules.map(m => (
          <Link className={`module ${m.kind}-module redesigned-module`} href={m.href} key={m.href}>
            <div className="module-topline"><span className="module-logo"><span className="module-emblem">{m.kind === "library" ? <LibraryLogo size={74}/> : m.kind === "ai" ? <AILogo size={74}/> : m.kind === "tchala" ? <span className="tchala-home-icon">UEH</span> : m.kind === "bac" ? <span className="tchala-home-icon">BAC</span> : <span className="tchala-home-icon">EL</span>}</span></span><span className="module-kicker">{m.kind === "library" ? "CENTRE DE DOCUMENTATION" : m.kind === "ai" ? "ASSISTANT INTELLIGENT" : m.kind === "tchala" ? "ARCHIVES UEH" : m.kind === "bac" ? "ARCHIVES DU BACCALAURÉAT" : "PATRIMOINE LITTÉRAIRE"}</span></div>
            <h2>{m.title}</h2><p>{m.description}</p>
            <ul>{m.points.map(point => <li key={point}><span>✓</span>{point}</li>)}</ul>
            <span className="arrow">{m.action} <b>↗</b></span>
          </Link>
        ))}
      </section>

      <section className="home-stats" aria-label="État de la plateforme">
        <div className="stat-card"><span>OBJECTIF CATALOGUE</span><strong>20 000</strong><small>Ressources académiques visées à terme</small></div>
        <div className="stat-card"><span>UTILISATEURS</span><strong>—</strong><small>Statistiques en préparation</small></div>
        <div className="stat-card"><span>RECHERCHES</span><strong>—</strong><small>Statistiques en préparation</small></div>
        <div className="stat-card"><span>DOCUMENTS ANALYSÉS</span><strong>—</strong><small>Fonction en préparation</small></div>
      </section>

      <section className="home-note"><span className="note-icon">✦</span><div><b>Innover aujourd'hui, bâtir demain.</b><p>Une initiative éducative haïtienne qui place la connaissance, la recherche et l'innovation au cœur du progrès.</p></div><span className="haiti-flag-emoji" role="img" aria-label="Drapeau d’Haïti">🇭🇹</span></section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Apprendre • Chercher • Comprendre • Innover</span></footer>
    </main>
  );
}
