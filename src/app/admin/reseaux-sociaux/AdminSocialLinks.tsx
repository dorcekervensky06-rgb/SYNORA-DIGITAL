"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Platform = "facebook" | "instagram" | "tiktok" | "linkedin";
type SocialLink = { platform: Platform; url: string; is_active: boolean };
const labels: Record<Platform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  linkedin: "LinkedIn"
};
const platforms: Platform[] = ["facebook", "instagram", "tiktok", "linkedin"];

export default function AdminSocialLinks() {
  const [links, setLinks] = useState<SocialLink[]>(platforms.map(platform => ({ platform, url: "", is_active: false })));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/social-links", { cache: "no-store" })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Chargement impossible.");
        const existing = new Map<Platform, SocialLink>((payload.links as SocialLink[]).map((item): [Platform, SocialLink] => [item.platform, item]));
        setLinks(platforms.map(platform => existing.get(platform) || { platform, url: "", is_active: false }));
      })
      .catch(err => setError(err instanceof Error ? err.message : "Erreur de chargement."))
      .finally(() => setLoading(false));
  }, []);

  function change(platform: Platform, patch: Partial<SocialLink>) {
    setLinks(current => current.map(item => item.platform === platform ? { ...item, ...patch } : item));
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/social-links", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ links })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Enregistrement impossible.");
      setLinks(payload.links || links);
      setMessage("Les liens des réseaux sociaux ont été enregistrés.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return <main className="shell section-shell">
    <header className="topbar">
      <Link className="brand" href="/admin"><span>SYNORA <b>DIGITAL</b><small>ADMINISTRATION</small></span></Link>
      <Link className="back-link" href="/admin">← Tableau de bord</Link>
    </header>
    <section className="catalog-panel synora-account-panel">
      <p className="eyebrow">PARAMÈTRES PUBLICS</p>
      <h1>Réseaux sociaux</h1>
      <p className="intro">Ajoutez ou modifiez les liens officiels affichés sur la page Contact. Un réseau désactivé reste enregistré mais n’apparaît pas au public.</p>
      {loading ? <p>Chargement des paramètres…</p> : <div className="synora-social-admin-list">
        {links.map(item => <article key={item.platform} className="module">
          <label htmlFor={"social-" + item.platform}>{labels[item.platform]}</label>
          <input id={"social-" + item.platform} type="url" inputMode="url" placeholder="https://…" value={item.url} onChange={event => change(item.platform, { url: event.target.value })} />
          <label className="synora-social-toggle">
            <input type="checkbox" checked={item.is_active} onChange={event => change(item.platform, { is_active: event.target.checked })} />
            Afficher publiquement
          </label>
        </article>)}
      </div>}
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <button className="pwa-install-button" type="button" onClick={() => void save()} disabled={loading || saving}>{saving ? "Enregistrement…" : "Enregistrer les liens"}</button>
    </section>
  </main>;
}
