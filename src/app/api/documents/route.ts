import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import pdf from "pdf-parse";

export const runtime = "nodejs";
export const maxDuration = 30;
const MAX_FILE_SIZE = 6 * 1024 * 1024;

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Connectez-vous pour consulter vos documents." }, { status: 401 });
    const { data, error } = await supabase.from("documents")
      .select("id,title,file_name,mime_type,file_size_bytes,processing_status,created_at")
      .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(30);
    if (error) throw error;
    return NextResponse.json({ documents: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Impossible de charger vos documents." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Connectez-vous pour importer un PDF." }, { status: 401 });

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Sélectionnez un fichier PDF." }, { status: 400 });
    if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf"))
      return NextResponse.json({ error: "Seuls les fichiers PDF sont acceptés." }, { status: 415 });
    if (file.size === 0 || file.size > MAX_FILE_SIZE)
      return NextResponse.json({ error: "Le PDF doit peser entre 1 octet et 6 Mo." }, { status: 413 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await pdf(buffer);
    const extractedText = (parsed.text ?? "").replace(/\u0000/g, "").trim().slice(0, 80000);
    if (extractedText.length < 40)
      return NextResponse.json({ error: "Aucun texte exploitable trouvé. Le PDF est peut-être scanné ou protégé." }, { status: 422 });

    const storagePath = `${user.id}/${crypto.randomUUID()}.pdf`;
    const { error: storageError } = await supabase.storage.from("user-documents").upload(storagePath, buffer, {
      contentType: "application/pdf", upsert: false
    });
    if (storageError) {
      return NextResponse.json({ error: "Le stockage des documents n’est pas encore configuré. Appliquez la migration SQL SYNORA avant l’importation." }, { status: 503 });
    }

    const { data, error } = await supabase.from("documents").insert({
      owner_id: user.id, title: file.name.replace(/\.pdf$/i, "").slice(0, 180),
      file_name: file.name.slice(0, 255), storage_path: storagePath,
      mime_type: "application/pdf", file_size_bytes: file.size,
      extracted_text: extractedText, processing_status: "processed"
    }).select("id,title,file_name,processing_status,created_at").single();

    if (error) {
      await supabase.storage.from("user-documents").remove([storagePath]);
      throw error;
    }
    return NextResponse.json({ document: data, extractedCharacters: extractedText.length });
  } catch {
    return NextResponse.json({ error: "L’importation du PDF a échoué. Vérifiez le fichier et réessayez." }, { status: 500 });
  }
}
