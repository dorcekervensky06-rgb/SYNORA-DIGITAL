import Link from "next/link";

export default function LegalPage(){
 return <main className="shell section-shell">
  <header className="topbar"><Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>INFORMATIONS JURIDIQUES</small></span></Link><Link className="back-link" href="/">← Accueil</Link></header>
  <section className="hero"><p className="eyebrow">INFORMATIONS LÉGALES</p><h1>Mentions<br/><em>légales.</em></h1><p className="intro">Informations relatives à l’édition, à l’hébergement et à l’utilisation de SYNORA DIGITAL.</p></section>
  <article className="catalog-panel synora-legal-content">
   <p><strong>Dernière mise à jour : 21 décembre 2026</strong></p>
   <h2>Édition du service</h2><p>SYNORA DIGITAL est une plateforme numérique portée par le projet SYNORA TECH, actuellement en cours de formalisation en Haïti. Le projet n’est pas présenté comme une société déjà immatriculée.</p>
   <p>Contact officiel : <a href="mailto:synoradigital509@gmail.com">synoradigital509@gmail.com</a><br/>WhatsApp : <a href="https://wa.me/50942089932" target="_blank" rel="noreferrer">+509 4208 9932</a></p>
   <h2>Hébergement et services techniques</h2><p>Hébergement et diffusion du site : Netlify. Services de base de données et d’authentification : Supabase. Certains contenus et ressources peuvent être fournis par des sources tierces identifiées sur leurs notices respectives.</p>
   <h2>Propriété intellectuelle et droits des contenus</h2><p>Les éléments graphiques, marques, textes originaux et éléments de conception propres à SYNORA DIGITAL sont protégés dans les limites prévues par les règles applicables. Les livres, documents, images, examens et autres ressources de tiers restent soumis aux droits de leurs auteurs, éditeurs et détenteurs. Leur présence dans un catalogue ne signifie pas que SYNORA en détient les droits.</p>
   <h2>Utilisation des ressources</h2><p>Les utilisateurs doivent respecter les conditions de consultation, de téléchargement et de réutilisation indiquées pour chaque ressource. Les contenus dont les droits ou les liens ne sont pas confirmés peuvent rester indisponibles jusqu’à vérification.</p>
   <h2>Responsabilité et disponibilité</h2><p>SYNORA DIGITAL s’efforce de fournir des informations exactes et un service accessible, mais peut connaître des interruptions, corrections ou opérations de maintenance. Les utilisateurs doivent vérifier les informations importantes auprès des sources officielles concernées.</p>
   <h2>Signalement</h2><p>Pour signaler une erreur, un contenu ou une question juridique relative à une ressource, utilisez l’espace <Link href="/feedback">Feedback</Link> ou écrivez à <a href="mailto:synoradigital509@gmail.com">synoradigital509@gmail.com</a>.</p>
  </article>
 </main>;
}
