"use client";

import { useEffect, useState } from "react";

type Setting = { title: string; body: string; enabled: boolean };

export default function HomepageNoticeEditor() {
  const [setting, setSetting] = useState<Setting>({
    title: "Créez votre compte pour accéder aux ressources",
    body: "L’inscription est obligatoire pour consulter les documents, les examens et les autres ressources de SYNORA Digital. Sans compte, vous pouvez uniquement découvrir la page d’accueil.",
    enabled: true
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/homepage-notice", { cache: "no-store" })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Chargement impossible.");
        if (active && payload.setting) setSetting(payload.setting);
      })
      .catch(error => { if (active) setMessage(error instanceof Error ? error.message : "Erreur de chargement."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/homepage-notice", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setting)
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Enregistrement impossible.");
      setSetting(payload.setting);
      setMessage("Message enregistré. La page d’accueil affichera cette version.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erreur d’enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-panel" aria-labelledby="homepage-notice-title">
      <div className="admin-section-heading">
        <div><p className="eyebrow">CONTENU PUBLIC</p><h2 id="homepage-notice-title">Message d’inscription sur l’accueil</h2></div>
        <span className="admin-count">Modifiable</span>
      </div>
      {loading ? <p className="admin-muted">Chargement du message…</p> : (
        <>
          <label className="admin-field-label" htmlFor="homepage-notice-heading">Titre</label>
          <input id="homepage-notice-heading" className="admin-input" maxLength={160} value={setting.title}
            onChange={event => setSetting(current => ({ ...current, title: event.target.value }))} />
          <label className="admin-field-label" htmlFor="homepage-notice-body">Texte affiché aux visiteurs</label>
          <textarea id="homepage-notice-body" className="admin-textarea" rows={4} maxLength={1200} value={setting.body}
            onChange={event => setSetting(current => ({ ...current, body: event.target.value }))} />
          <label className="admin-checkbox-label">
            <input type="checkbox" checked={setting.enabled}
              onChange={event => setSetting(current => ({ ...current, enabled: event.target.checked }))} />
            Afficher ce message sur la page d’accueil
          </label>
          <div className="admin-form-actions">
            <button className="admin-action" type="button" onClick={() => void save()} disabled={saving || loading}>
              {saving ? "Enregistrement…" : "Enregistrer le message"}
            </button>
          </div>
        </>
      )}
      {message && <p className="admin-muted" role="status">{message}</p>}
    </section>
  );
}
