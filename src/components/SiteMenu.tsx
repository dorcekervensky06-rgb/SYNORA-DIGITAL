"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const groups = [
  { title: "Espaces SYNORA", links: [
    ["/bibliotheque", "Bibliothèque numérique"],
    ["/ai", "SYNORA AI"],
    ["/eritaj-litere", "Héritage littéraire"],
    ["/tchala-ueh", "TCHALA UEH"],
    ["/baccalaureat", "Examens du Baccalauréat"]
  ]},
  { title: "Communauté", links: [
    ["/mon-espace", "Mon espace"],
    ["/notifications", "Notifications"],
    ["/actualites", "Annonces"],
    ["/feedback", "Feedback et réclamations"]
  ]},
  { title: "À découvrir", links: [
    ["/a-propos", "Qui sommes-nous ?"],
    ["/contact", "Contact"],
    ["/don", "Faire un don"],
    ["/politique-confidentialite", "Politique de confidentialité"],
    ["/mentions-legales", "Mentions légales"]
  ]}
] as const;

export default function SiteMenu() {
  const [open,setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => { if(event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown",close);
    document.addEventListener("keydown",key);
    return () => { document.removeEventListener("mousedown",close); document.removeEventListener("keydown",key); };
  },[]);
  return <div className="synora-menu" ref={root}>
    <button className="synora-menu-trigger" type="button" aria-expanded={open} aria-controls="synora-site-menu" onClick={()=>setOpen(v=>!v)}>
      <span className={open?"synora-menu-glyph is-open":"synora-menu-glyph"}><i/><i/><i/></span>
      <span>Menu</span>
    </button>
    {open && <div className="synora-menu-panel" id="synora-site-menu">
      <div className="synora-menu-heading"><div><small>EXPLORER</small><strong>Navigation SYNORA</strong></div><button type="button" aria-label="Fermer le menu" onClick={()=>setOpen(false)}>×</button></div>
      {groups.map(group=><section className="synora-menu-group" key={group.title}>
        <h3>{group.title}</h3>
        {group.links.map(([href,label])=><Link href={href} key={href} onClick={()=>setOpen(false)}>{label}<span aria-hidden="true">↗</span></Link>)}
      </section>)}
      <Link className="synora-menu-login" href="/connexion" onClick={()=>setOpen(false)}>Connexion / Créer un compte</Link>
    </div>}
  </div>;
}
