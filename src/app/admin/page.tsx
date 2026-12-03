"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Book = {
  id: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  publication_year: number | null;
  language: string | null;
  description: string | null;
  subjects: string[];
  source_name: string | null;
  source_url: string | null;
  access_url: string | null;
  rights_status: string;
  rights_note: string | null;
  is_published: boolean;
};

type FormState = Omit<Book, "id"> & { id?: string };
const blank: FormState = {
  title: "", subtitle: "", authors: [""], publisher: "", publication_year: null,
  language: "fr", description: "", subjects: [], source_name: "", source_url: "",
  access_url: "", rights_status: "bibliographic_record_only",
  rights_note: "Notice bibliographique uniquement. Vérifier les droits avant toute diffusion de fichier.",
  is_published: true
};
const rightsOptions = [
  ["bibliographic_record_only", "Notice bibliographique uniquement"],
  ["rights_unverified", "Droits non vérifiés"],
  ["public_domain_verified", "Domaine public vérifié"],
  ["open_access_licensed", "Open Access — licence identifiée"],
  ["free_access_authorized", "Accès gratuit autorisé"],
  ["limited_access", "Accès limité"],
  ["permission_required", "Autorisation nécessaire"]
];

export default function AdminPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [form, setForm] = useState<FormState>(blank);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/books", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Accès refusé.");
      setBooks(data.books ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger le catalogue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function edit(book: Book) {
    setForm({ ...book, authors: book.authors?.length ? book.authors : [""], subjects: book.subjects ?? [] });
    setNotice("");
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const payload = {
        ...form,
        authors: form.authors.map((a) => a.trim()).filter(Boolean),
        subjects: form.subjects,
        publication_year: form.publication_year ? Number(form.publication_year) : null,
        subtitle: form.subtitle || null,
        publisher: form.publisher || null,
        language: form.language || null,
        description: form.description || null,
        source_name: form.source_name || null,
        source_url: form.source_url || null,
        access_url: form.access_url || null,
        rights_note: form.rights_note || null
      };
      const response = await fetch("/api/admin/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Enregistrement impossible.");
      setNotice(form.id ? "Notice mise à jour." : "Notice ajoutée.");
      setForm(blank);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur d’enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Supprimer définitivement cette notice ?")) return;
    setError(""); setNotice("");
    const response = await fetch(`/api/admin/books?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Suppression impossible."); return; }
    setNotice("Notice supprimée.");
    await load();
  }

  const visibleBooks = books.filter((book) =>
    `${book.title} ${book.authors.join(" ")}`.toLocaleLowerCase().includes(filter.toLocaleLowerCase())
  );

  const fieldStyle: React.CSSProperties = { display: "grid", gap: 6, fontSize: 13 };
  const inputStyle: React.CSSProperties = { width: "100%", padding: "11px 12px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--background)", color: "var(--foreground)", font: "inherit" };

  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span>SYNORA <b>DIGITAL</b><small>ADMINISTRATION</small></span></Link>
        <Link className="back-link" href="/">← Retour à l’accueil</Link>
      </header>
      <section style={{ padding: "32px 0 20px" }}>
        <p className="eyebrow">ESPACE ADMINISTRATEUR</p>
        <h1 style={{ margin: "8px 0" }}>Gestion du catalogue</h1>
        <p className="intro">Ajouter, modifier et retirer les notices bibliographiques SYNORA.</p>
        <strong>{books.length}</strong> notice(s) enregistrée(s)
      </section>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="privacy-note">{notice}</p>}
      <section style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.1fr)", gap: 22, alignItems: "start" }}>
        <form onSubmit={save} className="catalog-panel" style={{ display: "grid", gap: 13 }}>
          <h2>{form.id ? "Modifier la notice" : "Nouvelle notice"}</h2>
          <label style={fieldStyle}>Titre *
            <input style={inputStyle} required value={form.title} onChange={(e) => update("title", e.target.value)} />
          </label>
          <label style={fieldStyle}>Auteur(s), séparés par des virgules *
            <input style={inputStyle} required value={form.authors.join(", ")} onChange={(e) => update("authors", e.target.value.split(",").map((x) => x.trim()))} />
          </label>
          <label style={fieldStyle}>Sous-titre
            <input style={inputStyle} value={form.subtitle ?? ""} onChange={(e) => update("subtitle", e.target.value)} />
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={fieldStyle}>Éditeur
              <input style={inputStyle} value={form.publisher ?? ""} onChange={(e) => update("publisher", e.target.value)} />
            </label>
            <label style={fieldStyle}>Année
              <input style={inputStyle} type="number" min="1000" max="2200" value={form.publication_year ?? ""} onChange={(e) => update("publication_year", e.target.value ? Number(e.target.value) : null)} />
            </label>
          </div>
          <label style={fieldStyle}>Langue
            <input style={inputStyle} value={form.language ?? ""} onChange={(e) => update("language", e.target.value)} />
          </label>
          <label style={fieldStyle}>Disciplines / mots-clés, séparés par des virgules
            <input style={inputStyle} value={form.subjects.join(", ")} onChange={(e) => update("subjects", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} />
          </label>
          <label style={fieldStyle}>Description
            <textarea style={{ ...inputStyle, minHeight: 90 }} value={form.description ?? ""} onChange={(e) => update("description", e.target.value)} />
          </label>
          <label style={fieldStyle}>Nom de la source
            <input style={inputStyle} value={form.source_name ?? ""} onChange={(e) => update("source_name", e.target.value)} />
          </label>
          <label style={fieldStyle}>URL de la source
            <input style={inputStyle} type="url" value={form.source_url ?? ""} onChange={(e) => update("source_url", e.target.value)} />
          </label>
          <label style={fieldStyle}>URL d’accès autorisée
            <input style={inputStyle} type="url" value={form.access_url ?? ""} onChange={(e) => update("access_url", e.target.value)} />
          </label>
          <label style={fieldStyle}>Statut des droits
            <select style={inputStyle} value={form.rights_status} onChange={(e) => update("rights_status", e.target.value)}>
              {rightsOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label style={fieldStyle}>Note sur les droits
            <textarea style={{ ...inputStyle, minHeight: 65 }} value={form.rights_note ?? ""} onChange={(e) => update("rights_note", e.target.value)} />
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input type="checkbox" checked={form.is_published} onChange={(e) => update("is_published", e.target.checked)} /> Publier cette notice dans le catalogue public
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button disabled={saving}>{saving ? "Enregistrement…" : form.id ? "Enregistrer les modifications" : "Ajouter la notice"}</button>
            {form.id && <button type="button" className="secondary" onClick={() => setForm(blank)}>Annuler</button>}
          </div>
        </form>
        <div className="catalog-panel">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
            <h2>Notices existantes</h2>
            <button type="button" className="secondary" onClick={() => void load()}>Actualiser</button>
          </div>
          <input style={{ ...inputStyle, margin: "12px 0" }} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer par titre ou auteur…" />
          {loading ? <p>Chargement…</p> : visibleBooks.map((book) => (
            <article key={book.id} style={{ padding: "13px 0", borderTop: "1px solid var(--border)", display: "flex", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ minWidth: 0 }}>
                <strong>{book.title}</strong>
                <small style={{ display: "block", color: "var(--muted-foreground)", marginTop: 4 }}>{book.authors.join(", ")} · {book.publication_year ?? "Année inconnue"}</small>
                <small style={{ color: "var(--muted-foreground)" }}>{book.is_published ? "Publié" : "Brouillon"} · {book.rights_status}</small>
              </div>
              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                <button type="button" className="secondary" onClick={() => edit(book)}>Modifier</button>
                <button type="button" className="secondary" onClick={() => void remove(book.id)}>Supprimer</button>
              </div>
            </article>
          ))}
          {!loading && visibleBooks.length === 0 && <p>Aucune notice trouvée.</p>}
        </div>
      </section>
      <p className="privacy-note" style={{ marginTop: 18 }}>Une notice bibliographique ne signifie pas qu’un fichier peut être distribué. Vérifiez les droits avant d’ajouter un lien de téléchargement.</p>
    </main>
  );
}
