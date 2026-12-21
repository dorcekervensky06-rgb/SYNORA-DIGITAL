import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";

export default function ContactPage() {
  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark"><LibraryLogo size={40}/></span><span>SYNORA <b>DIGITAL</b><small>NOUS CONTACTER</small></span></Link>
        <Link className="back-link" href="/">← Accueil</Link>
      </header>
      <section className="hero">
        <p className="eyebrow">CONTACTS ET ASSISTANCE</p>
        <h1>Restons<br/><em>en contact.</em></h1>
        <p className="intro">Une question, une demande de partenariat ou besoin d’assistance ? L’équipe SYNORA DIGITAL peut être contactée par les canaux officiels ci-dessous.</p>
      </section>
      <section className="modules">
        <article className="module library-module"><h2>Courriel</h2><p>Pour les demandes générales, partenariats et communications institutionnelles.</p><a className="arrow" href="mailto:synoradigital509@gmail.com">synoradigital509@gmail.com ↗</a></article>
        <article className="module ai-module"><h2>WhatsApp</h2><p>Pour une prise de contact rapide avec l’équipe SYNORA.</p><a className="arrow" href="https://wa.me/50942089932" target="_blank" rel="noreferrer">+509 4208 9932 ↗</a></article>
        <article className="module"><h2>Feedback et réclamations</h2><p>Envoyez une suggestion, une réclamation ou signalez un problème technique.</p><Link className="arrow" href="/feedback">Accéder à l’espace Feedback ↗</Link></article>
      </section>
    </main>
  );
}
