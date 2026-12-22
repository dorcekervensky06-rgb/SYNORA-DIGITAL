"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LibraryLogo } from "@/components/Logos";
import AuthActions from "@/components/AuthActions";

type Book = {
  id: string;
  title: string;
  subtitle?: string | null;
  authors?: string[] | null;
  publisher?: string | null;
  publication_year?: number | null;
  language?: string | null;
  description?: string | null;
  subjects?: string[] | null;
  source_name?: string | null;
  source_url?: string | null;
  rights_status: string;
  rights_note?: string | null;
  access_url?: string | null;
  has_pdf_link?: boolean;
  cover_url?: string | null;
  document_type?: string | null;
};

type LibraryCategory = { id: string; name: string; slug: string; description?: string | null };
type LibraryDiscipline = { id: string; name: string; slug: string; category_id: string; description?: string | null };

const rightsLabels: Record<string, string> = {
  public_domain_verified: "Domaine public vérifié",
  open_access_licensed: "Accès ouvert — licence identifiée",
  free_access_authorized: "Consultation gratuite autorisée",
  limited_access: "Accès limité",
  bibliographic_record_only: "Notice bibliographique uniquement",
  rights_unverified: "Droits non vérifiés",
  permission_required: "Autorisation nécessaire"
};

function documentTypeLabel(value?: string | null) {
  const type = (value ?? "").trim().toLowerCase().replace(/[ -]+/g, "_");
  const labels: Record<string, string> = {
    book: "LIVRE", livre: "LIVRE", ebook: "LIVRE NUMÉRIQUE", roman: "ROMAN",
    article: "ARTICLE SCIENTIFIQUE", chapter: "CHAPITRE D’OUVRAGE",
    report: "RAPPORT", rapport: "RAPPORT", research_report: "RAPPORT DE RECHERCHE",
    memoir: "MÉMOIRE", memoire: "MÉMOIRE", "mémoire_de_master": "MÉMOIRE DE MASTER",
    "mémoire_de_licence": "MÉMOIRE DE LICENCE", "thèse_de_doctorat": "THÈSE DE DOCTORAT",
    legal_document: "DOCUMENT JURIDIQUE", archival_document: "DOCUMENT D’ARCHIVES",
    institutional_document: "DOCUMENT INSTITUTIONNEL", anthology: "ANTHOLOGIE",
    excerpt: "EXTRAIT", extrait: "EXTRAIT", technical_standard: "NORME TECHNIQUE",
    "travail_dirigé_de_master": "TRAVAIL DIRIGÉ DE MASTER"
  };
  return labels[type] ?? (value ? value.replace(/[_-]+/g, " ").toLocaleUpperCase("fr") : "DOCUMENT");
}

function BookCover({ book }: { book: Book }) {
  if (book.cover_url) {
    return <div className="book-cover"><img src={book.cover_url} alt={`Couverture de ${book.title}`} loading="lazy" /></div>;
  }
  return (
    <div className="book-cover book-cover-generated" aria-label={`Couverture illustrative SYNORA pour ${book.title}`}>
      <span className="cover-brand">SYNORA · COLLECTION</span>
      <span className="cover-rule" />
      <strong>{book.title}</strong>
      <span className="cover-author">{book.authors?.join(", ") || "Auteur non renseigné"}</span>
      <span className="cover-year">{book.publication_year || "ÉDITION NUMÉRIQUE"}</span>
    </div>
  );
}

export default function LibraryPage() {
  const [query, setQuery] = useState("");
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filtersError, setFiltersError] = useState("");
  const searchSequence = useRef(0);
  const [searched, setSearched] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [categories, setCategories] = useState<LibraryCategory[]>([]);
  const [disciplines, setDisciplines] = useState<LibraryDiscipline[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [disciplineId, setDisciplineId] = useState("");
  const [language, setLanguage] = useState("");

  async function search(
    event?: React.FormEvent,
    term = query,
    filters: { categoryId: string; disciplineId: string; language: string } = { categoryId, disciplineId, language },
    pageNumber = 1
  ) {
    event?.preventDefault();
    const requestId = ++searchSequence.current;
    setQuery(term);
    setCurrentPage(pageNumber);
    setLoading(true);
    setError("");
    setSearched(true);
    try {
      const params = new URLSearchParams();
      params.set("q", term.trim());
      params.set("page", String(pageNumber));
      params.set("page_size", "24");
      if (filters.categoryId) params.set("category_id", filters.categoryId);
      if (filters.disciplineId) params.set("discipline_id", filters.disciplineId);
      if (filters.language) params.set("language", filters.language);
      const response = await fetch(`/api/books?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La recherche n’a pas abouti.");
      if (requestId !== searchSequence.current) return;
      setBooks(data.books ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(Math.max(1, data.total_pages ?? 1));
    } catch (err) {
      if (requestId !== searchSequence.current) return;
      setBooks([]);
      setTotal(0);
      setTotalPages(1);
      setCurrentPage(1);
      setError(err instanceof Error ? err.message : "Erreur de recherche.");
    } finally {
      if (requestId === searchSequence.current) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/library-filters")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Filtres indisponibles.");
        if (active) {
          setCategories(data.categories ?? []);
          setDisciplines(data.disciplines ?? []);
        }
      })
      .catch(() => {
        if (active) setFiltersError("Les filtres de la bibliothèque sont momentanément indisponibles.");
      });

    const initialQuery = new URLSearchParams(window.location.search).get("q") ?? "";
    void search(undefined, initialQuery, { categoryId: "", disciplineId: "", language: "" });
    return () => { active = false; };
  }, []);

  return (
    <main className="shell section-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><LibraryLogo size={38} /></span>
          <span>SYNORA <b>DIGITAL</b><small>BIBLIOTHÈQUE ACADÉMIQUE</small></span>
        </Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}><AuthActions /><Link className="back-link" href="/">← Accueil</Link></div>
      </header>

      <section className="library-banner">
        <div>
          <p className="eyebrow">SYNORA · BIBLIOTHÈQUE NUMÉRIQUE</p>
          <h1>Le savoir à<br /><em>explorer.</em></h1>
          <p className="intro">Explorez un catalogue multidisciplinaire de livres, articles, travaux universitaires et archives. SYNORA vous conduit vers la bibliothèque qui héberge chaque ressource.</p>
        </div>
        <div className="banner-art">
          <LibraryLogo size={130} />
          <span>RECHERCHER · DÉCOUVRIR · CONSULTER</span>
        </div>
      </section>

      <section className="catalog-panel">
        <div className="section-heading">
          <div><span className="eyebrow">CATALOGUE SYNORA</span><h2>Que souhaitez-vous trouver ?</h2></div>
          <span className="source-pill">Catalogue documentaire</span>
        </div>
        <form className="search" onSubmit={(event) => search(event)}>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Titre, auteur, discipline, mot-clé…" aria-label="Rechercher dans le catalogue SYNORA" />
          <button disabled={loading}>{loading ? "Recherche…" : "Rechercher"}</button>
        </form>
        <div className="library-filters" aria-label="Filtres du catalogue">
          <label className="library-filter">
            <span>Catégorie</span>
            <select
              value={categoryId}
              onChange={(event) => {
                const nextCategoryId = event.target.value;
                setCategoryId(nextCategoryId);
                setDisciplineId("");
                void search(undefined, query, { categoryId: nextCategoryId, disciplineId: "", language });
              }}
            >
              <option value="">Toutes les catégories</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <label className="library-filter">
            <span>Discipline</span>
            <select
              value={disciplineId}
              disabled={!categoryId}
              onChange={(event) => {
                const nextDisciplineId = event.target.value;
                setDisciplineId(nextDisciplineId);
                void search(undefined, query, { categoryId, disciplineId: nextDisciplineId, language });
              }}
            >
              <option value="">Toutes les disciplines</option>
              {disciplines.filter((discipline) => discipline.category_id === categoryId).map((discipline) => (
                <option key={discipline.id} value={discipline.id}>{discipline.name}</option>
              ))}
            </select>
          </label>
          <label className="library-filter">
            <span>Langue</span>
            <select
              value={language}
              onChange={(event) => {
                const nextLanguage = event.target.value;
                setLanguage(nextLanguage);
                void search(undefined, query, { categoryId, disciplineId, language: nextLanguage });
              }}
            >
              <option value="">Toutes les langues</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="de">Deutsch</option>
              <option value="it">Italiano</option>
              <option value="pt">Português</option>
              <option value="nl">Nederlands</option>
              <option value="ar">العربية</option>
              <option value="zh">中文</option>
              <option value="ja">日本語</option>
              <option value="ko">한국어</option>
              <option value="ru">Русский</option>
              <option value="tr">Türkçe</option>
              <option value="hi">हिन्दी</option>
              <option value="sw">Kiswahili</option>
              <option value="ca">Català</option>
              <option value="da">Dansk</option>
              <option value="no">Norsk</option>
              <option value="sv">Svenska</option>
              <option value="fi">Suomi</option>
              <option value="pl">Polski</option>
              <option value="cs">Čeština</option>
              <option value="el">Ελληνικά</option>
              <option value="he">עברית</option>
              <option value="other">Autres langues</option>
              <option value="und">Langue non renseignée</option>
            </select>
          </label>
          <button
            className="filter-reset"
            type="button"
            onClick={() => {
              setCategoryId("");
              setDisciplineId("");
              setLanguage("");
              void search(undefined, query, { categoryId: "", disciplineId: "", language: "" });
            }}
          >
            Réinitialiser les filtres
          </button>
        </div>
      </section>

      <section className="catalog-results">
        <div className="section-heading">
          <div><span className="eyebrow">COLLECTION SYNORA</span><h2>{searched ? "Résultats du catalogue" : "Découvrez les ressources"}</h2></div>
          {searched && <span className="result-count">{total} résultat(s)</span>}
        </div>

        {filtersError && <p role="alert" className="error">{filtersError}</p>}
        {error && <p role="alert" className="error">{error}</p>}
        {searched && !loading && books.length === 0 && !error && (
          <div className="empty-state"><p>Aucune ressource trouvée. Essayez un autre mot-clé ou une discipline différente.</p></div>
        )}
        <div className="results">
          {books.map((book) => (
            <article className="book" key={book.id}>
              <BookCover book={book} />
              <div className="book-info">
                <span className="resource-type">{documentTypeLabel(book.document_type)}</span>
                <h3>{(book.access_url || book.source_url) ? <Link href={`/lecteur-document?url=${encodeURIComponent(book.access_url || book.source_url || "")}&title=${encodeURIComponent(book.title)}&retour=${encodeURIComponent("/bibliotheque")}`} aria-label={`Ouvrir le document ${book.title}`}>{book.title}</Link> : book.title}</h3>
                {book.subtitle && <p>{book.subtitle}</p>}
                <p className="book-authors">{book.authors?.join(", ") || "Auteur non renseigné"}</p>
                <small>{[book.publication_year, book.publisher, book.language?.toUpperCase()].filter(Boolean).join(" · ")}</small>
                {book.subjects?.length ? <small className="book-subjects">{book.subjects.slice(0, 3).join(" · ")}</small> : null}
                <small className="book-source">Source : {book.source_name || "Source à préciser"}</small>
                <small>{rightsLabels[book.rights_status] ?? "Statut des droits à vérifier"}</small>
                {book.has_pdf_link && !book.access_url && <small>Un lien PDF est enregistré ; consultation suspendue jusqu’à la vérification des droits.</small>}
                {book.has_pdf_link && book.access_url && <small>PDF vérifié et accessible.</small>}
                {(book.access_url || book.source_url) ? (
                  <Link className="arrow book-consult" href={`/lecteur-document?url=${encodeURIComponent(book.access_url || book.source_url || "")}&title=${encodeURIComponent(book.title)}&retour=${encodeURIComponent("/bibliotheque")}`}>
                    Ouvrir dans le lecteur SYNORA →
                  </Link>
                ) : (
                  <span className="book-no-link">Aucun lien source enregistré pour cette notice.</span>
                )}
                {book.rights_note && <small>{book.rights_note}</small>}
              </div>
            </article>
          ))}
        </div>
        {searched && !loading && books.length > 0 && (
          <nav className="library-pagination" aria-label="Pagination des résultats">
            <button type="button" className="filter-reset" disabled={currentPage <= 1 || loading} onClick={() => void search(undefined, query, { categoryId, disciplineId, language }, currentPage - 1)}>← Précédent</button>
            <span aria-live="polite">Page {currentPage} sur {totalPages}</span>
            <button type="button" className="filter-reset" disabled={currentPage >= totalPages || loading} onClick={() => void search(undefined, query, { categoryId, disciplineId, language }, currentPage + 1)}>Suivant →</button>
          </nav>
        )}
        {searched && !loading && books.length > 0 && (
          <p className="catalog-return-hint">Le document s’ouvre dans un nouvel onglet. SYNORA reste ouvert dans cet onglet : revenez ici pour poursuivre votre recherche.</p>
        )}
      </section>

      <section className="catalog-partners">
        <div className="section-heading">
          <div><span className="eyebrow">COLLECTIONS PARTENAIRES</span><h2>Explorer les bibliothèques partenaires</h2></div>
        </div>
        <div className="partner-links">
          <a href="https://haitiana.org/en/" target="_blank" rel="noopener noreferrer">
            <b>Haitiana · Bibliographie d’Haïti et des études haïtiennes</b>
            <span>1 014 notices bibliographiques vérifiées ou documentées; les textes intégraux gardent leurs propres droits.</span>
          </a>
          <a href="https://classiques.uqam.ca/" target="_blank" rel="noopener noreferrer">
            <b>Les Classiques des sciences sociales</b>
            <span>Ouvrages en sciences humaines et sociales; seuls les PDF directs vérifiés seront proposés à la lecture.</span>
          </a>
          <a href="https://gallica.bnf.fr/" target="_blank" rel="noopener noreferrer">
            <b>Gallica · Bibliothèque nationale de France</b>
            <span>Livres, archives et documents numérisés; accès PDF selon les fichiers disponibles.</span>
          </a>
          <a href="https://www.persee.fr/" target="_blank" rel="noopener noreferrer">
            <b>Persée</b>
            <span>Revues et articles scientifiques en sciences humaines et sociales.</span>
          </a>
          <a href="https://www.erudit.org/" target="_blank" rel="noopener noreferrer">
            <b>Érudit</b>
            <span>Revues savantes et publications en sciences humaines et sociales.</span>
          </a>
          <a href="https://books.openedition.org/" target="_blank" rel="noopener noreferrer">
            <b>OpenEdition Books</b>
            <span>Livres scientifiques en sciences humaines et sociales.</span>
          </a>
          <a href="https://www.cairn.info/" target="_blank" rel="noopener noreferrer">
            <b>Cairn.info</b>
            <span>Revues et ouvrages académiques; accès intégral selon les droits.</span>
          </a>
          <a href="https://hal.science/" target="_blank" rel="noopener noreferrer">
            <b>HAL</b>
            <span>Archive ouverte de publications et travaux de recherche.</span>
          </a>
          <a href="https://www.ncbi.nlm.nih.gov/books/" target="_blank" rel="noopener noreferrer">
            <b>NCBI Bookshelf · SYNORA MÉDECINE</b>
            <span>Ouvrages et références en médecine, santé, sciences biomédicales et soins. Les PDF directs ne sont affichés qu’après vérification technique.</span>
          </a>
          <a href="https://www.oapen.org/" target="_blank" rel="noopener noreferrer">
            <b>OAPEN</b>
            <span>Livres académiques en accès ouvert.</span>
          </a>
          <a href="https://www.doabooks.org/" target="_blank" rel="noopener noreferrer">
            <b>Directory of Open Access Books</b>
            <span>Répertoire de livres scientifiques en accès ouvert.</span>
          </a>
          <a href="https://www.dloc.com/" target="_blank" rel="noopener noreferrer">
            <b>Digital Library of the Caribbean</b>
            <span>Collections numériques sur les Caraïbes, Haïti, l’histoire et les patrimoines régionaux.</span>
          </a>
        </div>
      </section>

      <aside className="rights-note">
        <b>Un catalogue, plusieurs bibliothèques partenaires</b>
        <p>SYNORA présente les notices et les liens de consultation. Le document reste hébergé par son site d’origine. Les possibilités de lecture, de prêt ou de téléchargement dépendent des conditions de chaque source et des droits associés.</p>
      </aside>
    </main>
  );
}
