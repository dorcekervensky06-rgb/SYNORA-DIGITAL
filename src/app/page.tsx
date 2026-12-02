import Link from "next/link";

const modules = [
  { title: "SYNORA Bibliothèque", description: "Rechercher des ouvrages, consulter les notices et accéder aux ressources autorisées.", href: "/bibliotheque" },
  { title: "SYNORA AI", description: "Discuter avec l’assistant et préparer l’analyse de documents PDF.", href: "/ai" }
];

export default function HomePage() {
  return (
    <main className="shell">
      <header className="topbar"><span className="brand">SYNORA <b>DIGITAL</b></span><span className="status">Plateforme numérique</span></header>
      <section className="hero">
        <p className="eyebrow">CONNAISSANCE · RECHERCHE · INTELLIGENCE</p>
        <h1>La connaissance,<br /><em>à portée de main.</em></h1>
        <p className="intro">Une plateforme qui rassemble une bibliothèque numérique et un assistant intelligent dans un même espace.</p>
      </section>
      <section className="modules" aria-label="Modules">
        {modules.map((module) => (
          <Link className="module" href={module.href} key={module.href}>
            <span className="module-kicker">EXPLORER LE MODULE</span>
            <h2>{module.title}</h2>
            <p>{module.description}</p>
            <span className="arrow">Ouvrir le module ↗</span>
          </Link>
        ))}
      </section>
      <footer>© {new Date().getFullYear()} SYNORA DIGITAL</footer>
    </main>
  );
}
