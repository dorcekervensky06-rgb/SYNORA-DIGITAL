import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

type ExternalBook = {
  id: string;
  title: string;
  authors: string[];
  publication_year: number | null;
  language: string | null;
  subjects: string[];
  source_name: string;
  source_url: string;
  access_url: string;
  cover_url: string | null;
  rights_status: string;
  rights_note: string;
  document_type: string;
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

async function searchOpenLibrary(query: string): Promise<{ books: ExternalBook[]; total: number }> {
  const haitian = /haiti|haitian|ayiti|etudes haitiennes|litterature haitienne/.test(normalize(query));
  const endpoint = haitian
    ? new URL("https://openlibrary.org/subjects/haitian_literature.json")
    : new URL("https://openlibrary.org/search.json");

  endpoint.searchParams.set("limit", "100");
  if (!haitian) {
    endpoint.searchParams.set("q", query);
    endpoint.searchParams.set("fields", "key,title,author_name,first_publish_year,cover_i,subject,language,ebook_access,ia,public_scan");
  }

  const response = await fetch(endpoint, {
    headers: { "User-Agent": "SYNORA-Digital/1.0" },
    next: { revalidate: 120 }
  });
  if (!response.ok) return { books: [], total: 0 };

  const payload = await response.json();
  const rows = haitian ? (payload.works ?? []) : (payload.docs ?? []);
  const books: ExternalBook[] = rows.map((item: any) => {
    const key = String(item.key ?? "");
    const authors = haitian
      ? (item.authors ?? []).map((author: any) => author.name).filter(Boolean)
      : (item.author_name ?? []);
    const year = item.first_publish_year ?? null;
    const coverId = haitian ? item.cover_id : item.cover_i;
    const ia = (item.ia ?? [])[0];
    const hasImmediateReader = !haitian && item.ebook_access === "full access" && Boolean(ia);
    const readerUrl = hasImmediateReader ? `https://archive.org/details/${encodeURIComponent(ia)}` : null;
    const url = key.startsWith("/") ? `https://openlibrary.org${key}` : "https://openlibrary.org";
    return {
      id: `openlibrary-${key.replace(/[^a-zA-Z0-9]/g, "-")}`,
      title: item.title ?? "Titre non renseigné",
      authors,
      publication_year: year,
      language: (item.language ?? [])[0] ?? null,
      subjects: (item.subject ?? []).slice(0, 5),
      source_name: hasImmediateReader ? "Internet Archive · Open Library" : "Open Library",
      source_url: url,
      access_url: readerUrl ?? "",
      cover_url: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : null,
      rights_status: hasImmediateReader ? "rights_unverified" : "bibliographic_record_only",
      rights_note: hasImmediateReader
        ? "Lecture en ligne disponible via Internet Archive. Les conditions de réutilisation dépendent de l’édition."
        : "Cette notice ne confirme pas un accès immédiat au texte intégral. SYNORA ne vous redirige pas vers une page de prêt ou de connexion.",
      document_type: "book"
    };
  });

  return { books, total: haitian ? (payload.work_count ?? books.length) : (payload.numFound ?? books.length) };
}

async function searchGutenberg(query: string): Promise<{ books: ExternalBook[]; total: number }> {
  const endpoint = new URL("https://gutendex.com/books/");
  endpoint.searchParams.set("search", query);
  const response = await fetch(endpoint, { next: { revalidate: 120 } });
  if (!response.ok) return { books: [], total: 0 };

  const payload = await response.json();
  const books: ExternalBook[] = await Promise.all((payload.results ?? []).map(async (item: any) => {
    const formats = item.formats ?? {};
    const readUrl = formats["text/html"] ?? formats["text/plain; charset=utf-8"] ?? formats["application/epub+zip"] ?? `https://www.gutenberg.org/ebooks/${item.id}`;
    return {
      id: `gutenberg-${item.id}`,
      title: item.title ?? "Titre non renseigné",
      authors: (item.authors ?? []).map((author: any) => author.name).filter(Boolean),
      publication_year: null,
      language: (item.languages ?? [])[0] ?? null,
      subjects: [...(item.subjects ?? []), ...(item.bookshelves ?? [])].slice(0, 5),
      source_name: "Project Gutenberg",
      source_url: `https://www.gutenberg.org/ebooks/${item.id}`,
      access_url: readUrl,
      cover_url: null,
      rights_status: readUrl ? "rights_unverified" : "bibliographic_record_only",
      rights_note: readUrl ? "Un fichier PDF est proposé par la source; les droits doivent être vérifiés pour le territoire de consultation." : "Notice bibliographique uniquement : aucun fichier PDF direct proposé par cette source.",
      document_type: "ebook"
    };
  });

  return { books, total: payload.count ?? books.length };
}

async function searchScientificArticles(query: string): Promise<{ books: ExternalBook[]; total: number }> {
  if (query.length < 2) return { books: [], total: 0 };
  const endpoint = new URL("https://api.openalex.org/works");
  endpoint.searchParams.set("search", query);
  endpoint.searchParams.set("per-page", "50");
  endpoint.searchParams.set("sort", "relevance_score:desc");
  endpoint.searchParams.set("filter", "type:article|review,is_paratext:false");
  const response = await fetch(endpoint, { next: { revalidate: 300 } });
  if (!response.ok) return { books: [], total: 0 };
  const payload = await response.json();

  const books: ExternalBook[] = (payload.results ?? []).map((item: any) => {
    const authors = (item.authorships ?? [])
      .slice(0, 8)
      .map((entry: any) => entry.author?.display_name)
      .filter(Boolean);
    const oa = item.open_access ?? {};
    const best = item.best_oa_location ?? {};
    const directRead = best.pdf_url || best.landing_page_url || oa.oa_url || null;
    const doiUrl = item.doi || item.id;
    return {
      id: `openalex-${String(item.id ?? "").split("/").pop()}`,
      title: item.title ?? "Titre non renseigné",
      authors,
      publication_year: item.publication_year ?? null,
      language: item.language ?? null,
      subjects: (item.topics ?? []).slice(0, 4).map((topic: any) => topic.display_name).filter(Boolean),
      source_name: item.primary_location?.source?.display_name || "OpenAlex · Références scientifiques",
      source_url: doiUrl,
      access_url: oa.is_oa && directRead ? directRead : "",
      cover_url: null,
      rights_status: oa.is_oa ? "open_access_licensed" : "limited_access",
      rights_note: oa.is_oa
        ? "Article signalé en accès ouvert par OpenAlex. Vérifiez la licence indiquée par la revue ou le dépôt."
        : "Référence scientifique repérée. Le texte intégral n’est pas confirmé en accès ouvert; aucun écran de connexion n’est présenté comme une lecture gratuite.",
      document_type: "article"
    };
  });

  return { books, total: payload.meta?.count ?? books.length };
}

async function searchExternalCatalogs(query: string) {
  if (query.length < 2) return { books: [] as ExternalBook[], total: 0 };
  const haitian = /haiti|haitian|ayiti|etudes haitiennes|litterature haitienne/.test(normalize(query));
  const [openLibrary, gutenberg, articles] = await Promise.all([
    searchOpenLibrary(query).catch(() => ({ books: [], total: 0 })),
    haitian ? Promise.resolve({ books: [] as ExternalBook[], total: 0 }) : searchGutenberg(query).catch(() => ({ books: [], total: 0 })),
    searchScientificArticles(query).catch(() => ({ books: [], total: 0 }))
  ]);

  const combined = [...openLibrary.books, ...gutenberg.books, ...articles.books];
  const seen = new Set<string>();
  const books = combined.filter((book) => {
    const key = normalize(`${book.title} ${book.authors.join(" ")}`);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { books, total: openLibrary.total + gutenberg.total + articles.total };
}

export async function GET(request: NextRequest) {
  const queryText = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (queryText.length > 180) {
    return NextResponse.json({ error: "Recherche trop longue." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    let internalBooks: any[] = [];
    let internalTotal = 0;

    if (url && anonKey) {
      const supabase = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false }
      });

      let requestBooks = supabase
        .from("books")
        .select(
          "id,title,subtitle,authors,publisher,publication_year,language,isbn,description,subjects,document_type,source_name,source_url,rights_status,rights_note,access_url,cover_url",
          { count: "exact" }
        )
        .eq("is_published", true)
        .order("title", { ascending: true })
        .limit(50);

      if (queryText) {
        requestBooks = requestBooks.textSearch("search_vector", queryText, {
          type: "websearch",
          config: "simple"
        });
      }

      const { data, error, count } = await requestBooks;
      if (!error) {
        internalBooks = data ?? [];
        internalTotal = count ?? 0;
      }
    }

    const external = await searchExternalCatalogs(queryText);
    const combined = [...internalBooks, ...external.books];
    const seen = new Set<string>();
    const books = combined.filter((book: any) => {
      const key = normalize(`${book.title} ${(book.authors ?? []).join(" ")}`);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 100);

    if (!url || !anonKey) {
      return NextResponse.json({ books, total: external.total, sources: ["Open Library", "Project Gutenberg"] });
    }

    return NextResponse.json({
      books,
      total: books.length,
      sources: ["Catalogue SYNORA", "Open Library", "Project Gutenberg"]
    });
  } catch {
    return NextResponse.json(
      { error: "Les catalogues SYNORA sont momentanément indisponibles." },
      { status: 503 }
    );
  }
}
