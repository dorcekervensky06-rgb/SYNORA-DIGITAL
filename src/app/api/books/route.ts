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

async function isVerifiedPdf(value: string): Promise<boolean> {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "SYNORA-Digital/1.0" },
      next: { revalidate: 3600 }
    });
    return response.ok && (response.headers.get("content-type") ?? "").toLowerCase().includes("application/pdf");
  } catch {
    return false;
  }
}

async function searchGutenberg(query: string): Promise<{ books: ExternalBook[]; total: number }> {
  const endpoint = new URL("https://gutendex.com/books/");
  endpoint.searchParams.set("search", query);
  const response = await fetch(endpoint, { next: { revalidate: 120 } });
  if (!response.ok) return { books: [], total: 0 };

  const payload = await response.json();
  const books: ExternalBook[] = await Promise.all((payload.results ?? []).map(async (item: any) => {
    const formats = item.formats ?? {};
    const readUrl = formats["application/pdf"] ?? "";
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
  }));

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

  const books: ExternalBook[] = await Promise.all((payload.results ?? []).map(async (item: any) => {
    const authors = (item.authorships ?? [])
      .slice(0, 8)
      .map((entry: any) => entry.author?.display_name)
      .filter(Boolean);
    const oa = item.open_access ?? {};
    const best = item.best_oa_location ?? {};
    const directRead = best.pdf_url || null;
    const verifiedPdf = Boolean(oa.is_oa && directRead && await isVerifiedPdf(directRead));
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
      access_url: verifiedPdf ? directRead! : "",
      cover_url: null,
      rights_status: verifiedPdf ? "open_access_licensed" : "bibliographic_record_only",
      rights_note: verifiedPdf
        ? "Lien direct vers un fichier PDF vérifié. Vérifiez la licence de la version hébergée par la source."
        : "Notice scientifique uniquement : aucun fichier PDF direct vérifié. SYNORA ne présente pas une page de revue ou un catalogue comme un PDF.",
      document_type: "article"
    };
  }));

  return { books, total: payload.meta?.count ?? books.length };
}

async function searchExternalCatalogs(query: string) {
  if (query.length < 2) return { books: [] as ExternalBook[], total: 0 };
  const haitian = /haiti|haitian|ayiti|etudes haitiennes|litterature haitienne/.test(normalize(query));
  const [gutenberg, articles] = await Promise.all([
    haitian ? Promise.resolve({ books: [] as ExternalBook[], total: 0 }) : searchGutenberg(query).catch(() => ({ books: [], total: 0 })),
    searchScientificArticles(query).catch(() => ({ books: [], total: 0 }))
  ]);

  const candidates = [...gutenberg.books, ...articles.books];
  const combined = await Promise.all(candidates.map(async (book) => {
    const valid = Boolean(book.access_url && await isVerifiedPdf(book.access_url));
    return { ...book, access_url: valid ? book.access_url : "", rights_status: valid ? book.rights_status : "bibliographic_record_only" };
  }));
  const seen = new Set<string>();
  const books = combined.filter((book) => {
    const key = normalize(`${book.title} ${book.authors.join(" ")}`);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { books, total: gutenberg.total + articles.total };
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
        .in("source_name", ["Les Classiques des sciences sociales", "DOAB"])
        .not("access_url", "is", null)
        .neq("access_url", "")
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

      // Fallback: older catalogue rows may not have a populated search_vector.
      // Search visible metadata so existing books remain discoverable.
      if (queryText.length >= 2 && (error || internalBooks.length === 0)) {
        const safeTerm = queryText.replace(/[,%()]/g, " ").trim();
        if (safeTerm) {
          const fallback = await supabase
            .from("books")
            .select("id,title,subtitle,authors,publisher,publication_year,language,isbn,description,subjects,document_type,source_name,source_url,rights_status,rights_note,access_url,cover_url")
            .eq("is_published", true)
            .in("source_name", ["Les Classiques des sciences sociales", "DOAB"])
            .not("access_url", "is", null)
            .neq("access_url", "")
            .or(`title.ilike.%${safeTerm}%,subtitle.ilike.%${safeTerm}%,description.ilike.%${safeTerm}%`)
            .order("title", { ascending: true })
            .limit(50);
          if (!fallback.error && fallback.data?.length) {
            internalBooks = fallback.data;
          }
        }
      }
    }

    // Catalogue public SYNORA : uniquement les ressources importées des sources
    // sélectionnées et dont le lien PDF direct est vérifié.
    const verifiedInternalBooks = await Promise.all(internalBooks.map(async (book) => {
      const valid = Boolean(book.access_url && await isVerifiedPdf(book.access_url));
      return { ...book, access_url: valid ? book.access_url : "" };
    }));
    const combined = verifiedInternalBooks;
    const seen = new Set<string>();
    const books = combined.filter((book: any) => {
      const key = normalize(`${book.title} ${(book.authors ?? []).join(" ")}`);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 100);

    if (!url || !anonKey) {
      return NextResponse.json({ books, total: books.length, sources: ["Les Classiques des sciences sociales · PDF directs vérifiés", "DOAB · PDF directs vérifiés"] });
    }

    return NextResponse.json({
      books,
      total: internalTotal || books.length,
      sources: ["Les Classiques des sciences sociales · PDF directs vérifiés", "DOAB · PDF directs vérifiés"]
    });
  } catch {
    return NextResponse.json(
      { error: "Les catalogues SYNORA sont momentanément indisponibles." },
      { status: 503 }
    );
  }
}
