import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ error: "Paramètre q requis." }, { status: 400 });
  if (q.length > 180) return NextResponse.json({ error: "Recherche trop longue." }, { status: 400 });
  try {
    const url = new URL("https://openlibrary.org/search.json");
    url.searchParams.set("q", q);
    url.searchParams.set("limit", "30");
    url.searchParams.set("fields", "key,title,author_name,first_publish_year,edition_count");
    const upstream = await fetch(url, { headers: { "User-Agent": "SYNORA-DIGITAL/1.0 (bibliographic research)" }, next: { revalidate: 300 } });
    if (!upstream.ok) throw new Error("Open Library indisponible.");
    const data = await upstream.json();
    return NextResponse.json({ books: data.docs ?? [], total: data.numFound ?? 0 });
  } catch {
    return NextResponse.json({ error: "Le catalogue externe est temporairement indisponible." }, { status: 502 });
  }
}
