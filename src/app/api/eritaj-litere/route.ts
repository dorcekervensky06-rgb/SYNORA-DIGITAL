import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const categories = new Set([
  "Roman",
  "Littérature",
  "Travail scientifique",
  "Articles",
  "Mémoires de licence",
  "Textes de loi",
  "Autres"
]);

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get("category")?.trim() ?? "";
  const search = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (!categories.has(category)) {
    return NextResponse.json({ error: "Catégorie Eritaj invalide." }, { status: 400 });
  }
  if (search.length > 120) {
    return NextResponse.json({ error: "Recherche trop longue." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: "La connexion au catalogue Eritaj n’est pas configurée." }, { status: 503 });
  }

  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    if (category === "Textes de loi") {
      let requestQuery = supabase
        .from("eritaj_legal_texts")
        .select("id,title,subtitle,issuing_authority,publication_year,language,instrument_type,subject_area,source_name,source_url,access_url,legal_status,rights_note,verification_note", { count: "exact" })
        .eq("is_published", true)
        .order("title", { ascending: true })
        .limit(60);

      if (search) {
        const safe = search.replace(/[,%()]/g, " ").trim();
        if (safe) requestQuery = requestQuery.or(`title.ilike.%${safe}%,issuing_authority.ilike.%${safe}%,subject_area.ilike.%${safe}%,source_name.ilike.%${safe}%`);
      }

      const { data, error, count } = await requestQuery;
      if (error) throw error;
      const resources = (data ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        author: item.issuing_authority,
        institution: item.instrument_type,
        year: item.publication_year,
        language: item.language,
        source_name: item.source_name,
        source_url: item.source_url,
        access_url: item.access_url,
        legal_status: item.legal_status,
        rights_note: item.rights_note,
        verification_note: item.verification_note,
        document_type: "legal"
      }));
      return NextResponse.json({ category, resources, total: count ?? resources.length });
    }

    let requestQuery = supabase
      .from("eritaj_academic_works")
      .select("id,title,author,institution,faculty_department,degree_level,publication_year,language,source_name,source_url,access_url,access_status,rights_note,verification_note", { count: "exact" })
      .eq("is_published", true)
      .eq("category", category)
      .order("title", { ascending: true })
      .limit(60);

    if (search) {
      const safe = search.replace(/[,%()]/g, " ").trim();
      if (safe) requestQuery = requestQuery.or(`title.ilike.%${safe}%,author.ilike.%${safe}%,institution.ilike.%${safe}%,source_name.ilike.%${safe}%`);
    }

    const { data, error, count } = await requestQuery;
    if (error) throw error;
    const resources = (data ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      author: item.author,
      institution: item.institution || item.faculty_department,
      year: item.publication_year,
      language: item.language,
      source_name: item.source_name,
      source_url: item.source_url,
      access_url: item.access_url,
      access_status: item.access_status,
      rights_note: item.rights_note,
      verification_note: item.verification_note,
      document_type: "academic"
    }));
    return NextResponse.json({ category, resources, total: count ?? resources.length });
  } catch {
    return NextResponse.json({ error: "Impossible de charger cette collection pour le moment." }, { status: 503 });
  }
}
