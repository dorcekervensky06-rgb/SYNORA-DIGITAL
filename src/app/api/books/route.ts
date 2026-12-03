import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const queryText = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (queryText.length > 180) {
    return NextResponse.json({ error: "Recherche trop longue." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json(
      { error: "Le catalogue SYNORA n’est pas encore connecté à sa base de données. La configuration Supabase est nécessaire." },
      { status: 503 }
    );
  }

  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    let requestBooks = supabase
      .from("books")
      .select(
        "id,title,subtitle,authors,publisher,publication_year,language,isbn,description,subjects,document_type,rights_status,rights_note,source_name,source_url,access_url,cover_url",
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
    if (error) {
      return NextResponse.json(
        { error: "Impossible de consulter le catalogue SYNORA. Vérifiez que le schéma de base de données a été installé." },
        { status: 503 }
      );
    }

    return NextResponse.json({ books: data ?? [], total: count ?? 0 });
  } catch {
    return NextResponse.json(
      { error: "Le catalogue SYNORA est momentanément indisponible." },
      { status: 503 }
    );
  }
}
