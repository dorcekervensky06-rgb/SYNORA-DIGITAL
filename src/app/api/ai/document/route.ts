import { NextRequest, NextResponse } from "next/server";
import { createRequire } from "node:module";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse") as (buffer: Buffer) => Promise<{
  text?: string;
  numpages?: number;
}>;

const MAX_PDF_BYTES = 4 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 36_000;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return NextResponse.json({ error: "Connectez-vous pour analyser un document avec SYNORA AI." }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choisissez un fichier PDF." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "Le PDF doit peser entre 1 octet et 4 Mo." }, { status: 413 });
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "Format non pris en charge. Joignez un fichier PDF." }, { status: 415 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json({ error: "Le fichier ne semble pas être un PDF valide." }, { status: 400 });
    }

    const parsed = await pdfParse(buffer);
    const extracted = (parsed.text || "").replace(/\u0000/g, "").trim();
    if (extracted.length < 40) {
      return NextResponse.json({
        error: "Aucun texte exploitable n’a été détecté. Ce PDF est peut-être numérisé comme image ; la reconnaissance OCR n’est pas encore disponible."
      }, { status: 422 });
    }

    const truncated = extracted.length > MAX_EXTRACTED_CHARS;
    const text = truncated ? extracted.slice(0, MAX_EXTRACTED_CHARS) : extracted;

    return NextResponse.json({
      fileName: file.name.slice(0, 180),
      pageCount: parsed.numpages ?? null,
      text,
      characterCount: extracted.length,
      truncated
    });
  } catch {
    return NextResponse.json({ error: "Impossible de lire ce PDF. Vérifiez que le fichier n’est pas endommagé ou protégé par mot de passe." }, { status: 422 });
  }
}
