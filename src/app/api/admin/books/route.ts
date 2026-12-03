import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const bookSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(300),
  subtitle: z.string().trim().max(300).nullable().optional(),
  authors: z.array(z.string().trim().min(1).max(160)).min(1).max(12),
  publisher: z.string().trim().max(200).nullable().optional(),
  publication_year: z.number().int().min(1000).max(2200).nullable().optional(),
  language: z.string().trim().max(20).nullable().optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  subjects: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  source_name: z.string().trim().max(200).nullable().optional(),
  source_url: z.string().url().max(1000).nullable().optional(),
  access_url: z.string().url().max(1000).nullable().optional(),
  rights_status: z.enum([
    "public_domain_verified",
    "open_access_licensed",
    "free_access_authorized",
    "limited_access",
    "bibliographic_record_only",
    "rights_unverified",
    "permission_required"
  ]).default("bibliographic_record_only"),
  rights_note: z.string().trim().max(2000).nullable().optional(),
  is_published: z.boolean().default(true)
});

async function getAdminClient() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { supabase, error: NextResponse.json({ error: "Connexion administrateur requise." }, { status: 401 }) };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    return { supabase, error: NextResponse.json({ error: "Accès réservé à l’administration." }, { status: 403 }) };
  }
  return { supabase, error: null };
}

export async function GET() {
  try {
    const { supabase, error } = await getAdminClient();
    if (error) return error;
    const { data, error: queryError } = await supabase
      .from("books")
      .select("id,title,subtitle,authors,publisher,publication_year,language,description,subjects,source_name,source_url,access_url,rights_status,rights_note,is_published,created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (queryError) return NextResponse.json({ error: "Impossible de charger le catalogue." }, { status: 503 });
    return NextResponse.json({ books: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Erreur lors du chargement du catalogue." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, error } = await getAdminClient();
    if (error) return error;
    const parsed = bookSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Données invalides. Vérifiez les champs du formulaire." }, { status: 400 });

    const { id, ...values } = parsed.data;
    const payload = {
      ...values,
      subtitle: values.subtitle ?? null,
      publisher: values.publisher ?? null,
      publication_year: values.publication_year ?? null,
      language: values.language ?? null,
      description: values.description ?? null,
      subjects: values.subjects ?? [],
      source_name: values.source_name ?? null,
      source_url: values.source_url ?? null,
      access_url: values.access_url ?? null,
      rights_note: values.rights_note ?? null
    };

    const result = id
      ? await supabase.from("books").update(payload).eq("id", id).select("id").maybeSingle()
      : await supabase.from("books").insert(payload).select("id").single();

    if (result.error || !result.data) {
      return NextResponse.json({ error: "La notice n’a pas pu être enregistrée." }, { status: 400 });
    }
    return NextResponse.json({ id: result.data.id }, { status: id ? 200 : 201 });
  } catch {
    return NextResponse.json({ error: "Erreur lors de l’enregistrement de la notice." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { supabase, error } = await getAdminClient();
    if (error) return error;
    const id = request.nextUrl.searchParams.get("id");
    if (!id || !z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Identifiant de notice invalide." }, { status: 400 });
    }
    const { error: deleteError } = await supabase.from("books").delete().eq("id", id);
    if (deleteError) return NextResponse.json({ error: "Impossible de supprimer cette notice." }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur lors de la suppression." }, { status: 500 });
  }
}
