"use client";

import { useEffect, useState } from "react";

type Stats = { total_visits: number; unique_visitors: number };

export default function VisitorStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    const key = "synora-parameters-visit-session";
    if (sessionStorage.getItem(key)) {
      fetch("/api/visit", { method: "GET", cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) throw new Error("stats");
          return response.json();
        })
        .then((data) => { if (active) setStats(data); })
        .catch(() => { if (active) setUnavailable(true); });
      return () => { active = false; };
    }

    sessionStorage.setItem(key, "1");
    fetch("/api/visit", { method: "POST", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("visit");
        return response.json();
      })
      .then((data) => { if (active) setStats(data); })
      .catch(() => { if (active) setUnavailable(true); });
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
        {unavailable ? "Statistiques temporairement indisponibles." : "Une visite correspond à une session de navigation sur ce portail. Les visiteurs uniques sont estimés à partir d’un identifiant technique haché."}
      </p>
    </div>
  );
}
