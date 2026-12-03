import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function authenticatedClient() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : user };
}

export async function GET() {
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: "Connectez-vous pour accéder à vos livres." }, { status: 401 });
    const { data, error } = await supabase.from("saved_books")
      .select("created_at, books(id,title,subtitle,authors,publisher,publication_year,language,description,subjects,rights_status,rights_note,access_url,source_url,cover_url)")
      .eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: "Impossible de charger vos livres. La collection personnelle doit être activée dans Supabase." }, { status: 503 });
    const books = (data ?? []).map((row: any) => ({ ...(Array.isArray(row.books) ? row.books[0] : row.books), saved_at: row.created_at })).filter((book: any) => book.id);
    return NextResponse.json({ books });
  } catch { return NextResponse.json({ error: "Une erreur est survenue lors du chargement de vos livres." }, { status: 500 }); }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: "Connectez-vous pour enregistrer un livre." }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const bookId = typeof body.bookId === "string" ? body.bookId : "";
    if (!UUID.test(bookId)) return NextResponse.json({ error: "Identifiant de livre invalide." }, { status: 400 });
    const { data: book, error: bookError } = await supabase.from("books").select("id").eq("id", bookId).eq("is_published", true).maybeSingle();
    if (bookError || !book) return NextResponse.json({ error: "Ce livre n'est pas disponible dans le catalogue." }, { status: 404 });
    const { error } = await supabase.from("saved_books").upsert({ user_id: user.id, book_id: bookId }, { onConflict: "user_id,book_id" });
    if (error) return NextResponse.json({ error: "Impossible d'enregistrer ce livre. Vérifiez que la table saved_books existe." }, { status: 503 });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch { return NextResponse.json({ error: "Une erreur est survenue lors de l'enregistrement." }, { status: 500 }); }
}

export async function DELETE(request: NextRequest) {
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: "Connectez-vous pour modifier vos livres." }, { status: 401 });
    const bookId = request.nextUrl.searchParams.get("bookId") ?? "";
    if (!UUID.test(bookId)) return NextResponse.json({ error: "Identifiant de livre invalide." }, { status: 400 });
    const { error } = await supabase.from("saved_books").delete().eq("user_id", user.id).eq("book_id", bookId);
    if (error) return NextResponse.json({ error: "Impossible de retirer ce livre de votre collection." }, { status: 503 });
    return NextResponse.json({ success: true });
  } catch { return NextResponse.json({ error: "Une erreur est survenue lors de la suppression." }, { status: 500 }); }
}
