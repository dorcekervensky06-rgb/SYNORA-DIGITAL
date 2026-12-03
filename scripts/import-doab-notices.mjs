import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const TARGET = Number(process.env.TARGET_CATALOGUE || 25000);
const BATCH = Number(process.env.BATCH_SIZE || 100);
const URL = "https://memo.doabooks.org/file/oapen/DOAB_KBART_books_with_download_url.tsv";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) throw new Error("Variables Supabase manquantes.");
const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

function stableId(value) {
  const hex = createHash("sha256").update(value).digest("hex").slice(0, 32).split("");
  hex[12] = "5";
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const h = hex.join("");
  return h.slice(0,8) + "-" + h.slice(8,12) + "-" + h.slice(12,16) + "-" + h.slice(16,20) + "-" + h.slice(20);
}
function decode(value) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}
function parseTsv(content) {
  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = lines[0].split("\t").map(s => s.trim().toLowerCase());
  return lines.slice(1).map(line => {
    const cells = line.split("\t");
    return Object.fromEntries(headers.map((key, i) => [key, decode(cells[i] || "")]));
  });
}
function value(row, patterns) {
  for (const [key, val] of Object.entries(row)) if (patterns.some(p => p.test(key)) && val) return val;
  return "";
}
function list(value) {
  return (value || "").split(/\s*[;|]\s*/).map(s => s.trim()).filter(Boolean).slice(0, 20);
}
function sourceUrl(row, doi) {
  const raw = value(row, [/landing/, /record/, /book.*url/]);
  let candidate = raw;
  if (!/^https?:\/\//i.test(candidate) && doi) candidate = "https://doi.org/" + doi;
  try {
    const url = new URL(candidate);
    if (url.protocol === "https:") return url.href;
  } catch {}
  return "https://directory.doabooks.org/";
}
async function existingIds() {
  const ids = new Set();
  for (let from = 0; from < 100000; from += 1000) {
    const { data, error } = await supabase.from("books").select("id").eq("source_name", "DOAB").range(from, from + 999);
    if (error) throw error;
    for (const row of data || []) ids.add(row.id);
    if (!data || data.length < 1000) break;
  }
  return ids;
}
const started = Date.now();
const [{ count, error: countError }, knownIds, feed] = await Promise.all([
  supabase.from("books").select("id", { count: "exact", head: true }),
  existingIds(),
  fetch(URL, { headers: { "User-Agent": "SYNORA-Digital/1.0" }, signal: AbortSignal.timeout(30000) })
]);
if (countError) throw countError;
if (!feed.ok) throw new Error("DOAB HTTP " + feed.status);
const rows = parseTsv(await feed.text());
const remaining = Math.max(0, TARGET - (count || 0));
console.log("Notices DOAB lues:", rows.length, "| catalogue actuel:", count || 0, "| à ajouter:", remaining);

const seen = new Set();
const candidates = [];
for (const row of rows) {
  const title = value(row, [/^title$/]).trim();
  if (!title) continue;
  const doi = value(row, [/^doi$/, /doi/]).trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
  const isbn = value(row, [/isbn/]).replace(/[^0-9x]/gi, "").toUpperCase();
  const authors = list(value(row, [/^author/, /creator/]));
  const landing = value(row, [/landing/, /record/, /book.*url/]);
  const key = doi ? "doi:" + doi : isbn ? "isbn:" + isbn : landing ? "url:" + landing : "title:" + title.toLowerCase() + "|" + authors.join("|").toLowerCase();
  if (seen.has(key)) continue;
  seen.add(key);
  const id = stableId("DOAB:metadata:" + key);
  if (knownIds.has(id)) continue;
  const yearText = value(row, [/publication.*date/, /^date$/]);
  const year = yearText.match(/\b(1[5-9]\d{2}|20\d{2})\b/)?.[0];
  candidates.push({
    id,
    title: title.slice(0, 1000),
    authors,
    publisher: value(row, [/publisher/]).slice(0, 200) || null,
    publication_year: year ? Number(year) : null,
    language: value(row, [/language/]).slice(0, 20) || null,
    subjects: list(value(row, [/subject/, /keyword/])),
    document_type: "book",
    source_name: "DOAB",
    source_url: sourceUrl(row, doi),
    access_url: null,
    rights_status: "bibliographic_record_only",
    rights_note: "Notice bibliographique issue du DOAB. Aucun PDF direct n'a été vérifié pour cette entrée. Consultez la notice source pour les informations d'éditeur et de licence. SYNORA ne copie ni ne réhéberge de fichier.",
    is_published: true
  });
}
const selected = candidates.slice(0, remaining);
console.log("Notices bibliographiques DOAB uniques prêtes:", selected.length);
let saved = 0;
for (let i = 0; i < selected.length; i += BATCH) {
  const { error } = await supabase.from("books").upsert(selected.slice(i, i + BATCH), { onConflict: "id" });
  if (error) throw error;
  saved += Math.min(BATCH, selected.length - i);
  console.log("Notices enregistrées:", saved + "/" + selected.length);
}
const { count: finalCount, error: finalError } = await supabase.from("books").select("id", { count: "exact", head: true });
if (finalError) throw finalError;
console.log("BILAN NOTICES", JSON.stringify({
  initial: count || 0,
  added: saved,
  final: finalCount || 0,
  target: TARGET,
  remaining: Math.max(0, TARGET - (finalCount || 0)),
  durationSeconds: Math.round((Date.now() - started) / 1000)
}, null, 2));
