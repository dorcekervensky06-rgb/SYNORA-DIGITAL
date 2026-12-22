import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import { createClient } from "@/lib/supabase/server";

const socialLabels: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  linkedin: "LinkedIn"
};

export default async function ContactPage() {
  let socialLinks: { platform: string; url: string }[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("site_social_links")
      .select("platform,url")
      .eq("is_active", true)
      .order("platform", { ascending: true });
    socialLinks = (data ?? []).filter(item => item.url);
  } catch {
    socialLinks = [];
  }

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
      {socialLinks.length > 0 && <section className="modules" aria-label="Réseaux sociaux officiels">
        <article className="module library-module">
          <h2>Nos réseaux sociaux</h2>
          <p>Retrouvez SYNORA DIGITAL sur ses plateformes officielles.</p>
          {socialLinks.map(item => <p key={item.platform}><a className="arrow" href={item.url} target="_blank" rel="noopener noreferrer">{socialLabels[item.platform] || item.platform} ↗</a></p>)}
        </article>
      </section>}
    </main>
  );
}
