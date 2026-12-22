import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

const HTML_ENTITIES: Record<string, string> = {
  amp: "&", apos: "'", quot: '"', lt: "<", gt: ">", nbsp: " ",
  Eacute: "É", eacute: "é", Egrave: "È", egrave: "è", Ecirc: "Ê", ecirc: "ê", Euml: "Ë", euml: "ë",
  Agrave: "À", agrave: "à", Aacute: "Á", aacute: "á", Acirc: "Â", acirc: "â", Auml: "Ä", auml: "ä",
  Ccedil: "Ç", ccedil: "ç", Igrave: "Ì", igrave: "ì", Iacute: "Í", iacute: "í", Icirc: "Î", icirc: "î", Iuml: "Ï", iuml: "ï",
  Ograve: "Ò", ograve: "ò", Oacute: "Ó", oacute: "ó", Ocirc: "Ô", ocirc: "ô", Ouml: "Ö", ouml: "ö",
  Ugrave: "Ù", ugrave: "ù", Uacute: "Ú", uacute: "ú", Ucirc: "Û", ucirc: "û", Uuml: "Ü", uuml: "ü",
  Ntilde: "Ñ", ntilde: "ñ", Yacute: "Ý", yacute: "ý", yuml: "ÿ",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…",
  bull: "•", middot: "·", copy: "©", reg: "®", trade: "™",
  laquo: "«", raquo: "»", oelig: "œ", OElig: "Œ", szlig: "ß",
  euro: "€", pound: "£", yen: "¥", cent: "¢", deg: "°",
  plusmn: "±", times: "×", divide: "÷", micro: "µ", para: "¶",
  sect: "§", acute: "´", cedil: "¸", circ: "ˆ", tilde: "˜"
};

function decodeHtml(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, code) => {
    if (code[0] === "#") {
      const point = code[1]?.toLowerCase() === "x"
        ? Number.parseInt(code.slice(2), 16)
        : Number.parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : entity;
    }
    return HTML_ENTITIES[code] ?? entity;
  });
}

function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  let cleaned = value.replace(/<[^>]*>/g, " ");
  for (let pass = 0; pass < 2; pass++) cleaned = decodeHtml(cleaned);
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  // Remove a title accidentally concatenated with an identical copy.
  for (let i = 0; i < cleaned.length; i++) {
    if (/\s/.test(cleaned[i]) && cleaned.slice(0, i).trim() === cleaned.slice(i + 1).trim()) {
      cleaned = cleaned.slice(0, i).trim();
      break;
    }
  }
  return cleaned;
}

function isPdfLink(value: unknown) {
  if (typeof value !== "string" || !value) return false;
  try { return new URL(value).pathname.toLowerCase().endsWith(".pdf"); } catch { return false; }
}

function normalize(value: string) {
  return cleanText(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

async function isVerifiedPdf(value: string, recordedPdfSignature = false): Promise<boolean> {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "SYNORA-Digital/1.0" },
      next: { revalidate: 3600 }
    });
    if (!response.ok) return false;

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    if (contentType.includes("application/pdf")) return true;

    // Some verified repositories serve PDFs as application/octet-stream.
    // Accept that header only when ingestion previously checked the PDF signature.
    return recordedPdfSignature && contentType.includes("application/octet-stream");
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
  const page = Number(request.nextUrl.searchParams.get("page") ?? "1");
  const pageSize = Number(request.nextUrl.searchParams.get("page_size") ?? "24");
  if (!Number.isInteger(page) || page < 1 || page > 10000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    return NextResponse.json({ error: "Paramètres de pagination invalides." }, { status: 400 });
  }
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  if (queryText.length > 180) {
    return NextResponse.json({ error: "Recherche trop longue." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    let internalBooks: any[] = [];
    let internalTotal = 0;
    let isMember = false;

    if (url && anonKey) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      isMember = Boolean(user);

      const categoryId = request.nextUrl.searchParams.get("category_id")?.trim() ?? "";
      const disciplineId = request.nextUrl.searchParams.get("discipline_id")?.trim() ?? "";
      const language = request.nextUrl.searchParams.get("language")?.trim().toLowerCase() ?? "";
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      const languagePattern = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i;
      if ((categoryId && !uuidPattern.test(categoryId)) || (disciplineId && !uuidPattern.test(disciplineId)) || (language && !languagePattern.test(language))) {
        return NextResponse.json({ error: "Filtre de catégorie, discipline ou langue invalide." }, { status: 400 });
      }

      const hasLibraryFilters = Boolean(categoryId || disciplineId);
      const publicBookFields = "id,title,subtitle,authors,publisher,publication_year,language,isbn,description,subjects,document_type,source_name,rights_status,rights_note,cover_url,search_vector";
      const memberBookFields = publicBookFields + ",source_url,access_url";
      const bookFields = isMember ? memberBookFields : publicBookFields;
      const filteredBookFields = `${bookFields},book_disciplines!inner(discipline_id,library_disciplines!inner(category_id))`;

      let requestBooks = supabase
        .from("books")
        .select(hasLibraryFilters ? filteredBookFields : bookFields, { count: "exact" })
        .eq("is_published", true);

      if (categoryId) {
        requestBooks = requestBooks.eq("book_disciplines.library_disciplines.category_id", categoryId);
      }
      if (disciplineId) {
        requestBooks = requestBooks.eq("book_disciplines.discipline_id", disciplineId);
      }
      if (language === "und") {
        requestBooks = requestBooks.is("language", null);
      } else if (language === "other") {
        requestBooks = requestBooks.not("language", "in", '("fr","en","es","de","it","pt","nl","ar","zh","ja","ko","ru","tr","hi","sw","ca","da","no","sv","fi","pl","cs","el","he")');
      } else if (language) {
        requestBooks = requestBooks.eq("language", language);
      }
      requestBooks = requestBooks.order("title", { ascending: true }).range(from, to);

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
          let fallbackQuery = supabase
            .from("books")
            .select(hasLibraryFilters ? filteredBookFields : bookFields, { count: "exact" })
            .eq("is_published", true);
          if (categoryId) {
            fallbackQuery = fallbackQuery.eq("book_disciplines.library_disciplines.category_id", categoryId);
          }
          if (disciplineId) {
            fallbackQuery = fallbackQuery.eq("book_disciplines.discipline_id", disciplineId);
          }
          if (language === "und") {
            fallbackQuery = fallbackQuery.is("language", null);
          } else if (language === "other") {
            fallbackQuery = fallbackQuery.not("language", "in", '("fr","en","es","de","it","pt","nl","ar","zh","ja","ko","ru","tr","hi","sw","ca","da","no","sv","fi","pl","cs","el","he")');
          } else if (language) {
            fallbackQuery = fallbackQuery.eq("language", language);
          }
          const fallback = await fallbackQuery
            .or(`title.ilike.%${safeTerm}%,subtitle.ilike.%${safeTerm}%,description.ilike.%${safeTerm}%`)
            .order("title", { ascending: true })
            .range(from, to);
          if (!fallback.error) {
            internalTotal = fallback.count ?? internalTotal;
            if (fallback.data?.length) internalBooks = fallback.data;
          }
        }
      }
    }

    // Catalogue SYNORA : notices publiées des sources retenues.
    // Les PDF directs sont revérifiés; les notices sans PDF restent visibles
    // avec un statut bibliographique explicite dans l'interface.
    const verifiedInternalBooks = await Promise.all(internalBooks.map(async (book) => {
      delete book.book_disciplines;
      const recordedPdfSignature = /PDF signature confirmed by automated check/i.test(book.rights_note ?? "");
      const rightsAllowed = ["public_domain_verified", "open_access_licensed", "free_access_authorized"].includes(book.rights_status);
      const valid = Boolean(isMember && rightsAllowed && book.access_url && await isVerifiedPdf(book.access_url, recordedPdfSignature));
      const title = cleanText(book.title) || "Titre non renseigné";
      const sourceName = cleanText(book.source_name);
      const authors = Array.isArray(book.authors) ? book.authors.map(cleanText).filter(Boolean) : [];
      return {
        ...book,
        title,
        subtitle: cleanText(book.subtitle),
        // Older Classiques imports sometimes copied the whole page title into
        // the author field. Do not display that duplicate as a false author.
        authors: sourceName === "Les Classiques des sciences sociales"
          ? authors.filter((author: string) => normalize(author) !== normalize(title))
          : authors,
        publisher: cleanText(book.publisher),
        description: cleanText(book.description),
        subjects: Array.isArray(book.subjects) ? book.subjects.map(cleanText).filter(Boolean) : [],
        source_name: sourceName,
        rights_note: cleanText(book.rights_note),
        source_url: isMember && (!isPdfLink(book.source_url) || rightsAllowed) ? book.source_url : "",
        access_url: valid ? book.access_url : "",
        has_pdf_link: isPdfLink(book.access_url) || isPdfLink(book.source_url)
      };
    }));
    // Keep the exact paginated rows returned by Supabase. Deduplicating only
    // after range(from, to) made pages shorter than page_size while total_pages
    // still described the full database result set. Repeated title/author pairs
    // are retained here because they can represent distinct editions or records;
    // duplicate review belongs in a separate, explicit data-cleaning workflow.
    const books = verifiedInternalBooks;

    if (!url || !anonKey) {
      return NextResponse.json({ books, total: books.length, sources: ["Les Classiques des sciences sociales · PDF directs vérifiés", "DOAB · PDF directs vérifiés", "NCBI Bookshelf · PDF directs vérifiés"] });
    }

    return NextResponse.json({
      books,
      total: internalTotal, 
      page,
      page_size: pageSize,
      total_pages: Math.ceil(internalTotal / pageSize),
      sources: ["Les Classiques des sciences sociales · PDF directs vérifiés", "DOAB · PDF directs vérifiés", "NCBI Bookshelf · PDF directs vérifiés"]
    });
  } catch {
    return NextResponse.json(
      { error: "Les catalogues SYNORA sont momentanément indisponibles." },
      { status: 503 }
    );
  }
}
