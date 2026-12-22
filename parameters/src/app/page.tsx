export const dynamic = "force-dynamic";

import VisitorStats from "./visitor-stats";

export default function Home() {
  return (
    <main className="public-shell">
      <header className="public-header">
        <a className="public-wordmark" href="/">SYNORA <span>PARAMETERS</span></a>
        <a className="public-admin-link" href="/admin-login">Accès administrateur</a>
      </header>

      <section className="public-hero">
        <p className="eyebrow">SYNORA DIGITAL · CENTRE DE CONTRÔLE</p>
        <h1>Une vue claire sur <em>l’écosystème SYNORA.</em></h1>
        <p className="public-lead">
          Portail de consultation du Centre de contrôle. Les informations affichées ici sont
          limitées aux statistiques globales de fréquentation. Les comptes, les rôles et les
          opérations administratives restent protégés.
        </p>
        <div className="public-status"><i /> Portail public disponible</div>
      </section>

      <section className="public-stats-section" aria-labelledby="visit-title">
        <div>
          <p className="eyebrow">FRÉQUENTATION DU PORTAIL</p>
          <h2 id="visit-title">Visites enregistrées</h2>
          <p className="public-muted">Statistiques agrégées, sans affichage d’adresse IP ni de données personnelles.</p>
        </div>
        <VisitorStats />
      </section>

      <section className="public-note">
        <div className="public-note-mark">S/</div>
        <div>
          <h2>Administration séparée et sécurisée</h2>
          <p>La consultation publique ne donne aucun accès aux dossiers utilisateurs, aux journaux détaillés, aux exports, aux changements de rôles ou aux clés techniques.</p>
        </div>
      </section>
    </main>
  );
}
