"use client";

import Link from "next/link";

export default function OfflinePage() {
  return <main className="shell pwa-offline"><span className="eyebrow">SYNORA DIGITAL</span><h1>Vous êtes hors ligne</h1><p>La connexion Internet est momentanément indisponible. Les contenus en ligne et votre compte seront de nouveau accessibles dès le retour de la connexion.</p><button type="button" onClick={() => window.location.reload()}>Réessayer</button><Link href="/">Retour à l’accueil</Link></main>;
}
