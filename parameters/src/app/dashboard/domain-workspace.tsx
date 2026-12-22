"use client";

import { useMemo, useState } from "react";

type Area = "projects" | "human_resources" | "crm" | "marketing" | "ai_operations" | "infrastructure" | "document_center";
type RecordItem = { id: string; area: Area; title: string; description: string; status: string; created_at: string; updated_at: string };
const areas: { id: Area; title: string; description: string }[] = [
  { id: "projects", title: "Gestion de projets", description: "Projets, responsables, échéances et état d’avancement." },
  { id: "human_resources", title: "Ressources humaines", description: "Registre administratif des équipes et affectations." },
  { id: "crm", title: "Relation utilisateurs (CRM)", description: "Suivi des demandes, relations et dossiers utilisateurs." },
  { id: "marketing", title: "Marketing", description: "Actions de communication, campagnes et calendrier éditorial." },
  { id: "ai_operations", title: "Gestion de l’intelligence artificielle", description: "Suivi des tâches, contrôles et opérations IA." },
  { id: "infrastructure", title: "Infrastructure et bases de données", description: "Registre des interventions, contrôles et opérations techniques." },
  { id: "document_center", title: "Centre documentaire", description: "Dossiers administratifs et documents de suivi." },
];
const statusLabels: Record<string, string> = { active: "Actif", planned: "Planifié", paused: "En pause", completed: "Terminé", archived: "Archivé" };

export default function DomainWorkspace({ initialRecords }: { initialRecords: RecordItem[] }) {
  const [records, setRecords] = useState(initialRecords);
  const [area, setArea] = useState<Area>("projects");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const counts = useMemo(() => areas.map(item => ({ ...item, count: records.filter(row => row.area === item.id && row.status !== "archived").length })), [records]);

  async function send(payload: Record<string, unknown>) {
    setBusy(String(payload.id || payload.action));
    setNotice(""); setError("");
    try {
      const response = await fetch("/api/admin/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Opération impossible.");
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Opération impossible.");
      return null;
    } finally { setBusy(""); }
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await send({ action: "workspace_create", area, title, description });
    if (result?.record) {
      setRecords(current => [result.record, ...current]);
      setTitle(""); setDescription("");
      setNotice("Élément enregistré.");
    }
  }

  async function changeStatus(item: RecordItem, status: string) {
    const result = await send({ action: "workspace_update", id: item.id, status });
    if (result?.record) {
      setRecords(current => current.map(row => row.id === item.id ? result.record : row));
      setNotice("Statut mis à jour.");
    }
  }

  async function archive(item: RecordItem) {
    if (!window.confirm("Archiver cet élément ? Il restera conservé dans le registre.")) return;
    const result = await send({ action: "workspace_archive", id: item.id });
    if (result?.success) {
      setRecords(current => current.map(row => row.id === item.id ? { ...row, status: "archived" } : row));
      setNotice("Élément archivé.");
    }
  }

  return <section className="section" id="domain-workspace">
    <div className="section-head"><div><p className="eyebrow">ESPACES DE GESTION</p><h2>Registres opérationnels</h2></div><span className="tag">7 espaces connectés à Staging</span></div>
    <p className="muted">Ces registres permettent de créer, suivre, mettre en pause, terminer et archiver des éléments administratifs. Ils ne remplacent pas les outils métier externes ni les opérations directes sur les modules publics.</p>
    {notice && <p className="notice" role="status">{notice}</p>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="branch-grid">{counts.map(item => <article className="branch" key={item.id}><strong>{item.title}</strong><span>{item.count} élément(s) actif(s)</span><small>{item.description}</small></article>)}</div>
    <form className="admin-form" onSubmit={create}>
      <h3>Créer un élément de suivi</h3>
      <label>Espace<select value={area} onChange={event => setArea(event.target.value as Area)}>{areas.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      <label>Titre<input required minLength={3} maxLength={180} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Description<textarea rows={3} maxLength={10000} value={description} onChange={event => setDescription(event.target.value)} /></label>
      <button disabled={!!busy}>{busy === "workspace_create" ? "Enregistrement…" : "Créer l’élément"}</button>
    </form>
    {areas.map(item => {
      const rows = records.filter(row => row.area === item.id);
      return <div className="workspace-area" key={item.id}>
        <div className="section-head"><div><h3>{item.title}</h3><small className="muted">{item.description}</small></div><span className="tag">{rows.length} entrée(s)</span></div>
        {rows.length === 0 ? <p className="muted">Aucun élément enregistré pour le moment.</p> : <div className="record-grid">{rows.map(row => <article className="record-card" key={row.id}>
          <div className="record-head"><strong>{row.title}</strong><span className={"record-status status-" + row.status}>{statusLabels[row.status] || row.status}</span></div>
          <p>{row.description || "Aucune description."}</p>
          <small>Mis à jour : {new Date(row.updated_at).toLocaleString("fr-FR")}</small>
          <div className="record-actions">
            <select aria-label={"Statut de " + row.title} value={row.status} disabled={!!busy || row.status === "archived"} onChange={event => void changeStatus(row, event.target.value)}>
              <option value="active">Actif</option><option value="planned">Planifié</option><option value="paused">En pause</option><option value="completed">Terminé</option>
            </select>
            {row.status !== "archived" ? <button className="ghost" disabled={!!busy} onClick={() => void archive(row)}>Archiver</button> : <span className="muted">Conservé</span>}
          </div>
        </article>)}</div>}
      </div>;
    })}
  </section>;
}
