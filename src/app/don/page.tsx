import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";

export default function DonationPage() {
  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark"><LibraryLogo size={40}/></span><span>SYNORA <b>DIGITAL</b><small>SOUTENIR LE PROJET</small></span></Link>
        <Link className="back-link" href="/">← Accueil</Link>
      </header>
      <section className="hero">
        <p className="eyebrow">CONTRIBUER À L’ACCÈS AU SAVOIR</p>
        <h1>Soutenir<br/><em>SYNORA DIGITAL.</em></h1>
        <p className="intro">Votre contribution aide à développer une plateforme haïtienne dédiée à l’apprentissage, à la recherche, à la documentation et à l’innovation.</p>
      </section>
      <section className="catalog-panel" style={{ maxWidth: 720, margin: "28px auto" }}>
        <h2>Faire un don</h2>
        <p>Pour connaître les modalités de contribution disponibles et obtenir les coordonnées de paiement confirmées, contactez directement l’équipe SYNORA. Nous ne publions aucun numéro de paiement non vérifié.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
          <a className="arrow" href="https://wa.me/50942089932" target="_blank" rel="noreferrer">Contacter SYNORA sur WhatsApp ↗</a>
          <a className="arrow" href="mailto:synoradigital509@gmail.com">Écrire par courriel ↗</a>
        </div>
      </section>
    </main>
  );
}
