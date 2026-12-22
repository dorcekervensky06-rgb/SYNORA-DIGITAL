import Link from "next/link";

export default function PrivacyPage(){
 return <main className="shell section-shell">
  <header className="topbar"><Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>INFORMATIONS ET CONFIDENTIALITÉ</small></span></Link><Link className="back-link" href="/">← Accueil</Link></header>
  <section className="hero"><p className="eyebrow">PROTECTION DES DONNÉES</p><h1>Politique de<br/><em>confidentialité.</em></h1><p className="intro">Cette page explique quelles informations peuvent être traitées lorsque vous utilisez SYNORA DIGITAL, pourquoi elles le sont et comment exercer vos demandes.</p></section>
  <article className="catalog-panel synora-legal-content">
   <p><strong>Dernière mise à jour : 21 décembre 2026</strong></p>
   <h2>1. Responsable du service</h2><p>SYNORA DIGITAL est une plateforme portée par le projet SYNORA TECH, actuellement en cours de formalisation en Haïti. Pour toute question relative à la confidentialité, écrivez à <a href="mailto:synoradigital509@gmail.com">synoradigital509@gmail.com</a>.</p>
   <h2>2. Informations susceptibles d’être collectées</h2><ul><li>Informations de compte : nom ou nom d’affichage, adresse e-mail et identifiant technique du compte.</li><li>Données d’utilisation nécessaires au fonctionnement : préférences, favoris, progression, journaux techniques et informations de session.</li><li>Contenus transmis volontairement : feedback, suggestions, réclamations et messages envoyés au support.</li><li>Notifications et interactions avec les espaces auxquels votre compte accède.</li></ul>
   <h2>3. Finalités du traitement</h2><p>Ces informations servent à créer et sécuriser les comptes, fournir les fonctionnalités, enregistrer les retours, gérer les notifications, prévenir les abus, diagnostiquer les incidents et améliorer les services.</p>
   <h2>4. Connexion et prestataires techniques</h2><p>La plateforme utilise Supabase pour les fonctions de base de données et d’authentification, ainsi que Netlify pour l’hébergement et la diffusion du site. Ces prestataires traitent certaines données techniques nécessaires au fonctionnement du service, conformément à leurs propres engagements et conditions.</p>
   <h2>5. Partage et sécurité</h2><p>Les données ne sont pas vendues à des annonceurs. Elles peuvent être accessibles aux personnes autorisées qui administrent la plateforme, ou communiquées lorsqu’une obligation légale l’exige. Des mesures techniques et organisationnelles sont mises en place pour limiter les accès non autorisés. Aucun service en ligne ne peut toutefois garantir un risque zéro.</p>
   <h2>6. Conservation</h2><p>Les données sont conservées pendant la durée nécessaire au fonctionnement du compte, au suivi des demandes, à la sécurité et aux obligations applicables. Certaines traces techniques peuvent être conservées temporairement pour détecter les incidents et les abus.</p>
   <h2>7. Vos demandes</h2><p>Vous pouvez demander l’accès, la correction ou la suppression des informations associées à votre compte, sous réserve des obligations de conservation et des vérifications nécessaires. Envoyez votre demande à <a href="mailto:synoradigital509@gmail.com">synoradigital509@gmail.com</a> depuis l’adresse liée au compte.</p>
   <h2>8. Cookies et stockage local</h2><p>Des mécanismes de session et de stockage technique peuvent être utilisés pour maintenir la connexion et assurer la sécurité. L’application peut également être installée sur votre appareil comme PWA et mettre en cache certains éléments nécessaires à son affichage. Les données privées et les réponses API ne sont pas destinées à être mises en cache hors ligne par le service worker.</p>
   <h2>9. Évolution de cette politique</h2><p>Cette politique peut être actualisée lorsque les fonctionnalités ou les exigences applicables évoluent. La date de mise à jour sera indiquée en haut de cette page.</p>
  </article>
 </main>;
}
