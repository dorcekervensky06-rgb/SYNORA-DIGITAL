import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Secrets Supabase manquants.");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const records = JSON.parse(await readFile("data/openalex-verified-214.json", "utf8"));
if (records.length !== 214) throw new Error(`Nombre inattendu: ${records.length}`);

function uuidFromUrl(value) {
  const h = createHash("sha256").update(value).digest("hex").slice(0, 32).split("");
  h[12] = "5";
  h[16] = ((parseInt(h[16], 16) & 3) | 8).toString(16);
  const s = h.join("");
  return `${s.slice(0,8)}-${s.slice(8,12)}-${s.slice(12,16)}-${s.slice(16,20)}-${s.slice(20)}`;
}
const existing = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from("books").select("id,doi,access_url").range(from, from + 999);
  if (error) throw new Error("Lecture Supabase impossible: " + error.message);
  existing.push(...(data ?? []));
  if (!data || data.length < 1000) break;
}
const urls = new Set(existing.map(x => x.access_url).filter(Boolean));
const dois = new Set(existing.map(x => String(x.doi ?? "").toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "")).filter(Boolean));
const ids = new Set(existing.map(x => x.id));
const additions = [];
let skipped = 0;
for (const r of records) {
  const doiKey = String(r.doi ?? "").toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
  const id = uuidFromUrl(r.pdf_url);
  if (urls.has(r.pdf_url) || ids.has(id) || (doiKey && dois.has(doiKey))) { skipped++; continue; }
  additions.push({
    id,
    title: r.title.slice(0, 1000),
    authors: r.authors.slice(0, 20),
    publication_year: r.publication_year,
    language: r.language,
    subjects: r.subject ? [r.subject] : [],
    document_type: "book",
    source_name: "OpenAlex",
    source_url: r.source_url,
    access_url: r.pdf_url,
    doi: r.doi,
    rights_status: "rights_unverified",
    rights_note: `PDF signature confirmed by automated check (HTTP ${r.http_status}, ${r.content_type}). OpenAlex licence declaration: ${r.license_declared ?? "not specified"}. This check confirms PDF format, not the legal licence or reuse permissions; verify the source terms before redistribution.`,
    is_published: true
  });
  urls.add(r.pdf_url); ids.add(id); if (doiKey) dois.add(doiKey);
}
let inserted = 0;
for (let i = 0; i < additions.length; i += 50) {
  const batch = additions.slice(i, i + 50);
  const { error, data } = await db.from("books").insert(batch).select("id");
  if (error) throw new Error("Insertion Supabase échouée: " + error.message);
  inserted += data?.length ?? batch.length;
  console.log(`Ajout: ${inserted}/${additions.length}`);
}
console.log(JSON.stringify({ verified_pdf_records: records.length, inserted, skipped_existing: skipped, rights_status: "rights_unverified", deployment: "not performed" }, null, 2));
