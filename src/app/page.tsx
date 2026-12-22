import Link from "next/link";
import { LibraryLogo, AILogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";
import PwaManager from "@/components/PwaManager";

const modules = [
  { title: "SYNORA Bibliothèque", description: "Recherchez des livres, des articles scientifiques, des mémoires et des ressources documentaires.", href: "/bibliotheque", kind: "library", image: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1000&q=85", action: "Accéder à la bibliothèque", points: ["Recherche documentaire", "Ressources et notices", "Favoris et lecture"] },
  { title: "SYNORA HÉRITAGE LITTÉRAIRE", description: "Explorez les œuvres haïtiennes, les travaux scientifiques et les textes juridiques.", href: "/eritaj-litere", kind: "heritage", image: "https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=1000&q=85", action: "Explorer les collections", points: ["Œuvres haïtiennes", "Travaux scientifiques", "Textes juridiques"] },
  { title: "SYNORA AI", description: "Un assistant intelligent pour comprendre, analyser et avancer dans vos travaux académiques.", href: "/ai", kind: "ai", image: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1000&q=85", action: "Discuter avec SYNORA AI", points: ["Assistant conversationnel", "Aide à la recherche", "Compréhension et synthèse"] },
  { title: "SYNORA TCHALA", description: "Consultez les anciens examens des entités et départements de l’Université d’État d’Haïti.", href: "/tchala-ueh", kind: "tchala", image: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1000&q=85", action: "Consulter les anciens examens", points: ["Entités de l’UEH", "Départements et matières", "Archives d’examens passés"] },
  { title: "SYNORA BACCALAURÉAT", description: "Retrouvez les anciens sujets du baccalauréat haïtien classés par année, matière, série et session.", href: "/baccalaureat", kind: "bac", image: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1000&q=85", action: "Consulter les examens", points: ["Archives du Baccalauréat", "Recherche par matière et série", "Examens et sujets vérifiés"] }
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

      <PwaManager />

      <nav className="home-nav" aria-label="Navigation principale">
        <Link className="active" href="/">Accueil</Link>
        <Link href="/bibliotheque">SYNORA Bibliothèque</Link>
        <Link href="/ai">SYNORA AI</Link>
        <Link href="/eritaj-litere">SYNORA HÉRITAGE LITTÉRAIRE</Link>
        <Link href="/tchala-ueh">SYNORA TCHALA</Link>
        <Link href="/baccalaureat">SYNORA BACCALAURÉAT</Link>
        <Link href="/mon-espace">Mon espace</Link>
        <Link href="/notifications">Notifications</Link>
        <Link href="/actualites">Annonces</Link>
        <Link href="/feedback">Feedback</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/don">Faire un don</Link>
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
            <img className="module-photo" src={m.image} alt="" loading="lazy" /><div className="module-topline"><span className="module-kicker">{m.kind === "library" ? "CENTRE DE DOCUMENTATION" : m.kind === "ai" ? "ASSISTANT INTELLIGENT" : m.kind === "tchala" ? "ARCHIVES UEH" : m.kind === "bac" ? "ARCHIVES DU BACCALAURÉAT" : "PATRIMOINE LITTÉRAIRE"}</span></div>
            <h2>{m.title}</h2><p>{m.description}</p>
            <ul>{m.points.map(point => <li key={point}><span>✓</span>{point}</li>)}</ul>
            <span className="arrow">{m.action} <b>↗</b></span>
          </Link>
        ))}
      </section>

      <section className="home-quick-links" aria-label="Services et communauté">
        <div><p className="eyebrow">SERVICES SYNORA</p><h2>Un espace pour chaque besoin</h2></div>
        <div className="home-quick-grid">
          <Link href="/feedback"><strong>Feedback et réclamations</strong><span>Envoyer une suggestion ou signaler un problème</span></Link>
          <Link href="/contact"><strong>Contact et assistance</strong><span>Contacter l’équipe SYNORA</span></Link>
          <Link href="/don"><strong>Faire un don</strong><span>Soutenir le développement de la plateforme</span></Link>
          <Link href="/actualites"><strong>Annonces</strong><span>Consulter les informations publiées</span></Link>
          <Link href="/notifications"><strong>Notifications</strong><span>Retrouver vos alertes personnelles</span></Link>
          <Link href="/mon-espace"><strong>Mon espace</strong><span>Gérer votre compte et vos activités</span></Link>
        </div>
      </section>

      <section className="home-note"><span className="note-icon">✦</span><div><b>Innover aujourd'hui, bâtir demain.</b><p>Une initiative éducative haïtienne qui place la connaissance, la recherche et l'innovation au cœur du progrès.</p></div><span className="haiti-flag-emoji" role="img" aria-label="Drapeau d’Haïti">🇭🇹</span></section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Apprendre • Chercher • Comprendre • Innover</span></footer>
    </main>
  );
}
