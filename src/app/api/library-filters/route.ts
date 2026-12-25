import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const revalidate = 300;

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: "La configuration de la bibliothèque est indisponible." }, { status: 503 });
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const [categoriesResult, disciplinesResult] = await Promise.all([
    supabase
      .from("library_categories")
      .select("id,name,slug,description,display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabase
      .from("library_disciplines")
      .select("id,name,slug,category_id,description,display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
  ]);

  if (categoriesResult.error || disciplinesResult.error) {
    const missingCatalogTables =
      categoriesResult.error?.code === "PGRST205" ||
      disciplinesResult.error?.code === "PGRST205";

    if (missingCatalogTables) {
      return NextResponse.json({ categories: [], disciplines: [] });
    }

    return NextResponse.json({ error: "Impossible de charger les catégories et disciplines." }, { status: 503 });
  }

  return NextResponse.json({
    categories: categoriesResult.data ?? [],
    disciplines: disciplinesResult.data ?? []
  });
}
