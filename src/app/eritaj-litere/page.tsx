import Link from "next/link";
import AuthActions from "@/components/AuthActions";
import { LibraryLogo } from "@/components/Logos";

const categories = [
  { title: "Roman", description: "Romans haïtiens et internationaux, classés dans une collection littéraire dédiée.", query: "Roman", icon: "R" },
  { title: "Littérature", description: "Œuvres littéraires, poésie, théâtre, nouvelles et autres créations.", query: "Littérature", icon: "L" },
  { title: "Travail scientifique", description: "Travaux de recherche, études et publications scientifiques.", query: "Travail scientifique", icon: "T" },
  { title: "Articles", description: "Articles scientifiques, académiques et de recherche.", query: "Article", icon: "A" },
  { title: "Mémoires de licence", description: "Mémoires universitaires de fin de cycle licence.", query: "Mémoire de licence", icon: "M" },
  { title: "Textes de loi", description: "Lois et textes juridiques publiés par des sources identifiables.", query: "Texte de loi", icon: "J" },
  { title: "Autres", description: "Autres documents et ressources patrimoniales qui ne relèvent pas des catégories précédentes.", query: "Eritaj", icon: "+" }
];

export default function EritajLiterePage() {
  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>SYNORA ERITAJ LITERÈ</small></span>
        </Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}><AuthActions /><Link className="back-link" href="/">← Accueil</Link></div>
      </header>
      <section className="library-banner">
        <div>
          <p className="eyebrow">SYNORA · PATRIMOINE LITTÉRAIRE ET SCIENTIFIQUE</p>
          <h1>SYNORA <em>ERITAJ LITERÈ</em></h1>
          <p className="intro">Un espace consacré à la conservation, au classement et à la consultation des œuvres littéraires, des recherches, des publications académiques et des textes juridiques.</p>
        </div>
        <div className="banner-art"><LibraryLogo size={130} /><span>PRÉSERVER · CLASSER · TRANSMETTRE</span></div>
      </section>
      <section className="catalog-panel">
        <div className="section-heading">
          <div><span className="eyebrow">STRUCTURE DU CATALOGUE</span><h2>Explorer les collections</h2></div>
          <span className="source-pill">7 catégories principales</span>
        </div>
        <p className="intro">Choisissez une catégorie pour rechercher les ressources correspondantes dans SYNORA Bibliothèque. Les documents non encore intégrés ne sont pas présentés comme disponibles.</p>
      </section>
      <section className="modules" aria-label="Catégories SYNORA ERITAJ LITERÈ">
        {categories.map((category) => (
          <Link className="module redesigned-module" href={`/bibliotheque?q=${encodeURIComponent(category.query)}`} key={category.title}>
            <div className="module-topline">
              <span className="module-logo"><span className="module-emblem"><span className="tchala-home-icon">{category.icon}</span></span></span>
              <span className="module-kicker">COLLECTION ERITAJ LITERÈ</span>
            </div>
            <h2>{category.title}</h2>
            <p>{category.description}</p>
            <span className="arrow">Explorer cette catégorie <b>↗</b></span>
          </Link>
        ))}
      </section>
      <aside className="rights-note">
        <b>Consultation et respect des droits</b>
        <p>Les notices et liens de consultation renvoient aux sources d’origine. La lecture et le téléchargement dépendent des droits et des conditions d’accès de chaque document.</p>
      </aside>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti <span>Préserver • Classer • Transmettre</span></footer>
    </main>
  );
}
