/**
 * SYNORA MÉDECINE — indexe les livres de NCBI Bookshelf.
 * Ne télécharge ni ne réhéberge aucun document.
 * Seuls les PDF directs répondant en application/pdf sont publiés.
 *
 * Variables: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * Options: MAX_RECORDS=1500, BATCH_SIZE=100, NCBI_API_KEY (facultatif)
 * Exécution: npm run catalog:medical
 */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MAX_RECORDS = Math.max(1, Number(process.env.MAX_RECORDS || 1500));
const BATCH_SIZE = Math.max(1, Number(process.env.BATCH_SIZE || 100));
const API_KEY = process.env.NCBI_API_KEY;
const UA = "SYNORA-Digital/1.0 (NCBI Bookshelf open-access catalogue indexer)";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont obligatoires.");
}
const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const decode = (value = "") => value
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const clean = (value = "") => decode(value.replace(/<[^>]+>/g, " "))
  .replace(/\s+/g, " ").trim();
const hashId = (url) => {
  const h = createHash("sha256").update(url).digest("hex").slice(0, 32).split("");
  h[12] = "5"; h[16] = ((parseInt(h[16], 16) & 3) | 8).toString(16);
  const v = h.join("");
  return `${v.slice(0,8)}-${v.slice(8,12)}-${v.slice(12,16)}-${v.slice(16,20)}-${v.slice(20)}`;
};
async function request(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json, application/xml, text/xml" },
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error(`NCBI HTTP ${response.status}: ${url}`);
  return response;
}
function xmlItem(xml, names) {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = xml.match(new RegExp(`<Item\\b(?=[^>]*\\bName=["']${escaped}["'])[^>]*>([\\s\\S]*?)<\\/Item>`, "i"));
    if (match) return clean(match[1]);
    const tag = xml.match(new RegExp(`<${escaped}>([\\s\\S]*?)<\\/${escaped}>`, "i"));
    if (tag) return clean(tag[1]);
  }
  return "";
}
function classify(title) {
  const t = title.toLowerCase();
  const rules = [
    ["Anatomie et physiologie", /anatom|physiolog/],
    ["Médecine clinique", /clinical medicine|medicine|diagnos|therapeut|internal medicine/],
    ["Chirurgie et urgences", /surg|emergency|trauma|critical care/],
    ["Pédiatrie et santé maternelle", /pediatr|child health|obstetric|gynecol|maternal|neonat/],
    ["Pharmacologie", /pharmac|drug|medication|toxicolog/],
    ["Soins infirmiers", /nurs|midwif/],
    ["Santé publique et épidémiologie", /public health|epidemiol|global health|community health/],
    ["Biologie et microbiologie", /biology|microbi|immunolog|genetic|cellular/],
    ["Santé mentale", /psychiatr|mental health|psycholog/],
    ["Nutrition", /nutrition|diet|food science/]
  ];
  return rules.filter(([, pattern]) => pattern.test(t)).map(([label]) => label).slice(0, 5);
}
async function verifyPdf(url) {
  try {
    const response = await fetch(url, {
      method: "HEAD", redirect: "follow", headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15000)
    });
    return response.ok && (response.headers.get("content-type") || "").toLowerCase().includes("pdf");
  } catch { return false; }
}
async function searchIds() {
  const term = "(medicine OR health OR nursing OR anatomy OR physiology OR pharmacology OR surgery OR pediatrics OR epidemiology OR public health OR mental health OR nutrition)";
  const url = new URL("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi");
  url.searchParams.set("db", "books");
  url.searchParams.set("term", term);
  url.searchParams.set("retmax", String(MAX_RECORDS));
  url.searchParams.set("retmode", "json");
  url.searchParams.set("sort", "relevance");
  if (API_KEY) url.searchParams.set("api_key", API_KEY);
  const payload = await (await request(url)).json();
  return (payload.esearchresult?.idlist || []).slice(0, MAX_RECORDS);
}
async function summaries(ids) {
  const url = new URL("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi");
  url.searchParams.set("db", "books");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("retmode", "xml");
  if (API_KEY) url.searchParams.set("api_key", API_KEY);
  const xml = await (await request(url)).text();
  return [...xml.matchAll(/<DocSum>([\s\S]*?)<\/DocSum>/gi)].map((m) => {
    const doc = m[1];
    const uid = doc.match(/<Id>(\d+)<\/Id>/i)?.[1] || "";
    const accession = xmlItem(doc, ["BookAccession", "BookID", "Accession"]);
    const title = xmlItem(doc, ["BookTitle", "Title"]);
    const author = xmlItem(doc, ["BookAuthor", "Author"]);
    const publisher = xmlItem(doc, ["Publisher"]);
    const date = xmlItem(doc, ["PubDate", "PublicationDate"]);
    const accessionMatch = (accession || doc).match(/NBK\d+/i);
    return { uid, accession: accessionMatch?.[0]?.toUpperCase() || "", title, author, publisher, date };
  });
}
async function main() {
  console.log("Recherche des ouvrages biomédicaux dans NCBI Bookshelf…");
  const ids = await searchIds();
  console.log("Notices candidates:", ids.length);
  const rows = [];
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);
    const docs = await summaries(batch);
    for (const doc of docs) {
      if (!doc.accession || !doc.title) continue;
      const pageUrl = `https://www.ncbi.nlm.nih.gov/books/${doc.accession}/`;
      const pdfUrl = `https://www.ncbi.nlm.nih.gov/books/${doc.accession}/pdf/Bookshelf_${doc.accession}.pdf`;
      if (!(await verifyPdf(pdfUrl))) continue;
      const year = doc.date.match(/\b(1[5-9]\d{2}|20\d{2})\b/)?.[0] || null;
      rows.push({
        id: hashId(pdfUrl),
        title: doc.title.slice(0, 1000),
        authors: doc.author ? [doc.author] : [],
        publisher: doc.publisher || "NCBI Bookshelf / National Library of Medicine",
        publication_year: year ? Number(year) : null,
        language: "en",
        subjects: classify(doc.title),
        document_type: "book",
        source_name: "NCBI Bookshelf",
        source_url: pageUrl,
        access_url: pdfUrl,
        rights_status: "free_access_authorized",
        rights_note: "Consultation gratuite via NCBI Bookshelf. Les droits de réutilisation et de redistribution restent soumis aux mentions de l'éditeur et de l'auteur; SYNORA ne copie ni ne réhéberge le PDF.",
        is_published: true
      });
    }
    console.log(`Notices traitées: ${Math.min(i + batch.length, ids.length)}/${ids.length}; PDF vérifiés: ${rows.length}`);
    await sleep(API_KEY ? 120 : 360);
  }
  const unique = [...new Map(rows.map((row) => [row.id, row])).values()];
  let saved = 0;
  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    const { error } = await supabase.from("books").upsert(unique.slice(i, i + BATCH_SIZE), { onConflict: "id" });
    if (error) throw new Error("Supabase: " + error.message);
    saved += Math.min(BATCH_SIZE, unique.length - i);
  }
  console.log("BILAN SYNORA MÉDECINE", JSON.stringify({
    candidates: ids.length, verifiedPdf: rows.length, unique: unique.length,
    saved, target: 1000, remaining: Math.max(0, 1000 - unique.length)
  }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
