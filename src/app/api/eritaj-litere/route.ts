import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const categories = new Set(["Œuvres haïtiennes", "Travaux scientifiques", "Textes juridiques"]);
const academicCategories = ["Articles", "Doctorat", "Licence", "Master", "Thèses"];
const allowedRights = ["public_domain_verified", "open_access_licensed", "free_access_authorized"];
const isPdfLink = (value: unknown) => {
  if (typeof value !== "string" || !value) return false;
  try { return new URL(value).pathname.toLowerCase().endsWith(".pdf"); } catch { return false; }
};
const isEpubLink = (value: unknown) => {\n  if (typeof value !== "string" || !value) return false;\n  try { return new URL(value).pathname.toLowerCase().endsWith(".epub"); } catch { return false; }\n};\nconst safeSourceUrl = (value: unknown, rightsAllowed: boolean) =>
  typeof value === "string" && (!isPdfLink(value) || rightsAllowed) ? value : "";

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get("category")?.trim() ?? "";
  const search = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (!categories.has(category)) {
    return NextResponse.json({ error: "Catégorie SYNORA HÉRITAGE LITTÉRAIRE invalide." }, { status: 400 });
  }
  if (search.length > 120) {
    return NextResponse.json({ error: "Recherche trop longue." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: "La connexion au catalogue n’est pas configurée." }, { status: 503 });
  }

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const isMember = Boolean(user);

    if (category === "Œuvres haïtiennes") {
      const fields = "id,title,author,publication_year,language,source_name,rights_status,rights_note,verification_note,document_type,resource_type" + (isMember ? ",source_url,access_url" : "");
      let query = supabase.from("eritaj_resources")
        .select(fields, { count: "exact" })
        .eq("is_published", true)
        .eq("resource_type", "oeuvre_haitienne")
        .order("title", { ascending: true })
        .limit(1500);
      if (search) {
        const safe = search.replace(/[,%()]/g, " ").trim();
        if (safe) query = query.or(`title.ilike.%${safe}%,author.ilike.%${safe}%,source_name.ilike.%${safe}%`);
      }
      const { data, error, count } = await query;
      if (error) throw error;
      const resources = ((data ?? []) as unknown as Record<string, any>[]).map((item) => ({
        id: item.id,
        title: item.title,
        author: item.author,
        year: item.publication_year,
        language: item.language,
        source_name: item.source_name,
        source_url: isMember ? safeSourceUrl(item.source_url, allowedRights.includes(item.rights_status)) : "",
        access_url: isMember && allowedRights.includes(item.rights_status) && isPdfLink(item.access_url) ? item.access_url : "",
        has_pdf_link: isPdfLink(item.access_url) || isPdfLink(item.source_url),
        access_status: isPdfLink(item.access_url) || isPdfLink(item.source_url) ? (allowedRights.includes(item.rights_status) ? "pdf_available_after_check" : "pdf_rights_pending") : "notice_only",
        rights_note: item.rights_note,
        verification_note: item.verification_note,
        document_type: "literary"
      }));
      const visibleResources = resources;
      return NextResponse.json({ category, resources: visibleResources, total: count ?? resources.length });
    }

    if (category === "Textes juridiques") {
      const fields = "id,title,subtitle,issuing_authority,publication_year,language,instrument_type,subject_area,source_name,legal_status,rights_note,verification_note" + (isMember ? ",source_url,access_url" : "");
      let query = supabase.from("eritaj_legal_texts")
        .select(fields, { count: "exact" })
        .eq("is_published", true)
        .order("title", { ascending: true })
        .limit(1500);
      if (search) {
        const safe = search.replace(/[,%()]/g, " ").trim();
        if (safe) query = query.or(`title.ilike.%${safe}%,issuing_authority.ilike.%${safe}%,subject_area.ilike.%${safe}%,source_name.ilike.%${safe}%`);
      }
      const { data, error, count } = await query;
      if (error) throw error;
      const resources = ((data ?? []) as unknown as Record<string, any>[]).map((item) => ({
        id: item.id,
        title: item.title,
        author: item.issuing_authority,
        institution: item.instrument_type,
        year: item.publication_year,
        language: item.language,
        source_name: item.source_name,
        source_url: isMember ? safeSourceUrl(item.source_url, false) : "",
        access_url: "",
        has_pdf_link: isPdfLink(item.access_url) || isPdfLink(item.source_url),
        has_epub_link: isEpubLink(item.access_url) || isEpubLink(item.source_url),\n        document_format: isPdfLink(item.access_url) || isPdfLink(item.source_url) ? "PDF" : isEpubLink(item.access_url) || isEpubLink(item.source_url) ? "EPUB" : "Non confirmé",\n        access_status: isPdfLink(item.access_url) || isPdfLink(item.source_url) ? "source_a_confirmer" : isEpubLink(item.access_url) || isEpubLink(item.source_url) ? "epub_source_a_confirmer" : "notice_only",
        legal_status: item.legal_status,
        rights_note: item.rights_note,
        verification_note: item.verification_note,
        document_type: "legal"
      }));
      const visibleResources = resources;
      return NextResponse.json({ category, resources: visibleResources, total: isMember ? visibleResources.length : (count ?? resources.length) });
    }

    const fields = "id,title,author,institution,faculty_department,degree_level,category,publication_year,language,source_name,access_status,rights_note,verification_note" + (isMember ? ",source_url,access_url" : "");
    let query = supabase.from("eritaj_academic_works")
      .select(fields, { count: "exact" })
      .eq("is_published", true)
      .in("category", academicCategories)
      .order("title", { ascending: true })
      .limit(1500);
    if (search) {
      const safe = search.replace(/[,%()]/g, " ").trim();
      if (safe) query = query.or(`title.ilike.%${safe}%,author.ilike.%${safe}%,institution.ilike.%${safe}%,source_name.ilike.%${safe}%`);
    }
    const { data, error, count } = await query;
    if (error) throw error;
    const resources = ((data ?? []) as unknown as Record<string, any>[]).map((item) => ({
      id: item.id,
      title: item.title,
      author: item.author,
      institution: item.institution || item.faculty_department || item.degree_level || item.category,
      year: item.publication_year,
      language: item.language,
      source_name: item.source_name,
      source_url: isMember ? safeSourceUrl(item.source_url, false) : "",
      access_url: "",
      has_pdf_link: isPdfLink(item.access_url) || isPdfLink(item.source_url),
      has_epub_link: isEpubLink(item.access_url) || isEpubLink(item.source_url),\n      document_format: isPdfLink(item.access_url) || isPdfLink(item.source_url) ? "PDF" : isEpubLink(item.access_url) || isEpubLink(item.source_url) ? "EPUB" : "Non confirmé",\n      access_status: isPdfLink(item.access_url) || isPdfLink(item.source_url) ? "source_a_confirmer" : isEpubLink(item.access_url) || isEpubLink(item.source_url) ? "epub_source_a_confirmer" : (item.access_status === "catalogue_record" ? "catalogue_record" : "notice_only"),
      rights_note: item.rights_note,
      verification_note: item.verification_note,
      document_type: "academic"
    }));
    const visibleResources = isMember ? resources.filter((item) => item.has_pdf_link) : resources;
    return NextResponse.json({ category, resources: visibleResources, total: isMember ? visibleResources.length : (count ?? resources.length) });
  } catch (error) {
    console.error("SYNORA HÉRITAGE catalogue:", error);
    return NextResponse.json({ error: "Impossible de charger cette collection pour le moment." }, { status: 503 });
  }
}
