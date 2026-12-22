"use client";

import { useEffect, useState } from "react";

type Stats = { total_visits: number; unique_visitors: number };

export default function VisitorStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    const sessionKey = "synora-parameters-visit-session";
    const visitorKey = "synora-parameters-visitor-id";

    async function load() {
      try {
        let response: Response;
        if (sessionStorage.getItem(sessionKey)) {
          response = await fetch("/api/visit", { method: "GET", cache: "no-store" });
        } else {
          let visitorId = localStorage.getItem(visitorKey);
          if (!visitorId) {
            visitorId = crypto.randomUUID();
            localStorage.setItem(visitorKey, visitorId);
          }
          response = await fetch("/api/visit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ visitorId }),
            cache: "no-store",
          });
          if (response.ok) sessionStorage.setItem(sessionKey, "1");
        }
        if (!response.ok) throw new Error("stats");
        const data = await response.json() as Stats;
        if (active) setStats(data);
      } catch {
        if (active) setUnavailable(true);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  return (
    <div className="public-stat-grid" aria-live="polite">
      <article className="public-stat">
        <span>Total des visites</span>
        <strong>{stats ? stats.total_visits.toLocaleString("fr-FR") : "—"}</strong>
      </article>
      <article className="public-stat">
        <span>Visiteurs uniques estimés</span>
        <strong>{stats ? stats.unique_visitors.toLocaleString("fr-FR") : "—"}</strong>
      </article>
      <p className="public-stats-caption">
        {unavailable ? "Statistiques temporairement indisponibles." : "Une visite correspond à une session de navigation. Un identifiant aléatoire est conservé sur l’appareil et haché avant stockage ; aucune adresse IP n’est enregistrée."}
      </p>
    </div>
  );
}
