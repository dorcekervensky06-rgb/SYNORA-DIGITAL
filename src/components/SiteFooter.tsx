import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";

const columns = [
  { title: "Nos espaces", links: [
    ["/bibliotheque","Bibliothèque numérique"],["/ai","SYNORA AI"],["/eritaj-litere","Héritage littéraire"],["/tchala-ueh","TCHALA UEH"],["/baccalaureat","Examens du Baccalauréat"]
  ]},
  { title: "Communauté", links: [
    ["/feedback","Feedback et réclamations"],["/actualites","Annonces"],["/notifications","Notifications"],["/mon-espace","Mon espace"]
  ]},
  { title: "SYNORA", links: [
    ["/a-propos","Qui sommes-nous ?"],["/contact","Contact"],["/don","Faire un don"],["/politique-confidentialite","Confidentialité"],["/mentions-legales","Mentions légales"]
  ]}
] as const;

export default function SiteFooter(){
  return <footer className="synora-footer">
    <div className="synora-footer-main">
      <div className="synora-footer-brand">
        <Link href="/" className="synora-footer-logo"><LibraryLogo size={42}/><span>SYNORA <b>DIGITAL</b></span></Link>
        <p>Une initiative éducative haïtienne pour apprendre, chercher, comprendre et innover.</p>
        <div className="synora-footer-social"><a href="https://www.facebook.com/" target="_blank" rel="noreferrer">Facebook</a><a href="https://www.instagram.com/" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.tiktok.com/" target="_blank" rel="noreferrer">TikTok</a><a href="https://www.linkedin.com/" target="_blank" rel="noreferrer">LinkedIn</a></div>
      </div>
      {columns.map(col=><div className="synora-footer-column" key={col.title}><h3>{col.title}</h3>{col.links.map(([href,label])=><Link href={href} key={href}>{label}</Link>)}</div>)}
    </div>
    <div className="synora-footer-contact"><span>Contact officiel : <a href="mailto:synoradigital509@gmail.com">synoradigital509@gmail.com</a></span><span>WhatsApp : <a href="https://wa.me/50942089932" target="_blank" rel="noreferrer">+509 4208 9932</a></span><Link className="synora-donate-link" href="/don">Soutenir SYNORA ↗</Link></div>
    <div className="synora-footer-bottom"><span>© {new Date().getFullYear()} SYNORA DIGITAL · Haïti</span><span>Apprendre · Chercher · Comprendre · Innover</span></div>
  </footer>;
}
