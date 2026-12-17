/**
 * SYNORA Eritaj Kiltirel — Academic PDF Harvester
 * Sources: OpenAlex, HAL, OpenAIRE Graph v3 (PDF records only).
 * Writes only verified direct PDFs to public.eritaj_academic_works. Catalogue-only records are excluded.
 * It never downloads, mirrors, or republishes PDF files.
 *
 * Required env:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 * Optional:
 *   MAX_PER_SOURCE=200
 *   DRY_RUN=true|false
 */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const MAX_PER_SOURCE = Math.min(5000, Math.max(1, Number(process.env.MAX_PER_SOURCE || 500)));
const DRY_RUN = String(process.env.DRY_RUN ?? "true").toLowerCase() === "true";
const EXPECTED_PROJECT = "xvrqejqwuhznfrfnszcl";

if (!SUPABASE_URL || !SERVICE_KEY) {
  throw new Error("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.");
}
const host = new URL(SUPABASE_URL).hostname;
if (!host.startsWith(`${EXPECTED_PROJECT}.`)) {
  throw new Error(`Safety stop: expected staging project ${EXPECTED_PROJECT}, received ${host}.`);
}
const db = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const TERMS = ["Haiti", "Haïti", "Haitian", "Haïtien", "Port-au-Prince"];
const UA = "SYNORA-Eritaj-ResearchHarvester/1.0 (academic discovery; contact: dorcekervensky06@gmail.com)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = v => String(v ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const arr = v => Array.isArray(v) ? v : (v ? [v] : []);
const first = (...values) => values.find(v => v !== undefined && v !== null && String(v).trim()) ?? null;

function uuidFrom(value) {
  const h = createHash("sha256").update(value).digest("hex").slice(0, 32).split("");
  h[12] = "5"; h[16] = ((parseInt(h[16], 16) & 3) | 8).toString(16);
  const s = h.join("");
  return `${s.slice(0,8)}-${s.slice(8,12)}-${s.slice(12,16)}-${s.slice(16,20)}-${s.slice(20)}`;
}
async function json(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(25000)
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500);
    throw new Error(`HTTP ${res.status} ${url} :: ${detail}`);
  }
  return res.json();
}
async function verifyPdf(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    let res = await fetch(u, {
      method: "GET", headers: { "User-Agent": UA, Range: "bytes=0-7" },
      redirect: "follow", signal: AbortSignal.timeout(18000)
    });
    if (!res.ok && res.status !== 206) return false;
    const type = (res.headers.get("content-type") || "").toLowerCase();
    const bytes = new Uint8Array(await res.arrayBuffer());
    return type.includes("pdf") || new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  } catch { return false; }
}
function relevant(text) {
  return /\bhaiti\b|haïti|haitian|haïtien|port[- ]au[- ]prince|ayiti/i.test(text || "");
}
function classify(title, type = "", abstract = "") {
  const s = `${title} ${type} ${abstract}`.toLowerCase();
  const article = /article|journal|conference|proceedings|revue|paper/.test(s);
  const bachelor = /bachelor|licence|undergraduate|undergraduate thesis|mémoire de licence/.test(s);
  const doctorate = /doctoral|doctorat|phd|ph\.d|dissertation|thèse/.test(s);
  const master = /master|maîtrise|masters|mémoire de master/.test(s);
  return {
    category: article ? "Articles" : bachelor ? "Mémoires de licence" : "Travail scientifique",
    degree_level: article ? "Article scientifique" : doctorate ? "Doctorat" : master ? "Master" : bachelor ? "Licence" : "Travail académique"
  };
}
function record({ title, author, institution, year, language, source, sourceUrl, pdfUrl, type, abstract }) {
  const c = classify(title, type, abstract);
  return {
    id: uuidFrom(pdfUrl),
    title: clean(title).slice(0, 1500),
    author: clean(author || "") || null,
    institution: clean(institution || source),
    degree_level: c.degree_level,
    category: c.category,
    publication_year: Number.isInteger(Number(year)) && Number(year) >= 1900 && Number(year) <= 2100 ? Number(year) : null,
    language: clean(language || "und").slice(0, 20),
    source_name: source,
    source_url: sourceUrl || pdfUrl,
    access_url: pdfUrl,
    access_status: "full_text_pdf",
    rights_note: "PDF direct repéré et contrôlé par signature PDF. Le contrôle confirme l'accès au fichier, pas une licence de republication. Consulter les conditions de la source; SYNORA ne télécharge ni ne réhéberge le fichier.",
    verification_note: "HTTP Range/GET check: signature %PDF- or PDF content-type confirmed. Keep unpublished pending metadata and rights review.",
    is_published: false
  };
}
function extractAuthors(v) {
  if (!v) return null;
  if (typeof v === "string") return clean(v);
  if (Array.isArray(v)) return v.map(x => clean(x?.author?.display_name || x?.display_name || x?.fullName || x?.fullname || x?.name || x)).filter(Boolean).join("; ");
  return clean(v.author?.display_name || v.display_name || v.fullName || v.fullname || v.name || "");
}
async function openAlex() {
  const found = new Map();
  for (const term of TERMS) {
    let page = 1;
    while (found.size < MAX_PER_SOURCE && page <= 8) {
      const u = new URL("https://api.openalex.org/works");
      u.searchParams.set("search", term);
      u.searchParams.set("filter", "has_content.pdf:true");
      u.searchParams.set("per-page", "100");
      u.searchParams.set("page", String(page));
      // Use ordinary page pagination: cursor paging requires an OpenAlex API key.
      u.searchParams.set("select", "id,doi,title,publication_year,type,language,authorships,primary_location,best_oa_location,locations,open_access,abstract_inverted_index");
      const data = await json(u);
      for (const w of data.results || []) {
        const title = clean(w.title);
        const abstract = Object.keys(w.abstract_inverted_index || {}).join(" ");
        if (!title || !relevant(`${title} ${abstract}`)) continue;
        const locations = [w.best_oa_location, w.primary_location, ...(w.locations || [])].filter(Boolean);
        const pdf = first(...locations.map(x => x.pdf_url));
        if (!pdf || found.has(pdf) || !(await verifyPdf(pdf))) continue;
        const loc = locations.find(x => x.pdf_url === pdf);
        const authors = (w.authorships || []).map(a => a.author?.display_name).filter(Boolean).join("; ");
        found.set(pdf, record({
          title, author: authors, institution: loc?.source?.display_name || "OpenAlex indexed source",
          year: w.publication_year, language: w.language || "und", source: "OpenAlex",
          sourceUrl: loc?.landing_page_url || w.doi || w.id, pdfUrl: pdf,
          type: w.type, abstract
        }));
        if (found.size >= MAX_PER_SOURCE) break;
      }
      if (!(data.results || []).length) break;
      page++;
      await sleep(180);
    }
    if (found.size >= MAX_PER_SOURCE) break;
  }
  console.log(`OpenAlex: ${found.size} PDF verified`);
  return [...found.values()];
}
async function hal() {
  const found = new Map();
  for (const term of TERMS) {
    if (found.size >= MAX_PER_SOURCE) break;
    const u = new URL("https://api.archives-ouvertes.fr/search/");
    u.searchParams.set("q", term);
    u.searchParams.set("wt", "json");
    u.searchParams.set("rows", "100");
    u.searchParams.set("fl", "title_s,authFullName_s,producedDateY_i,language_s,uri_s,fileMain_s,files_s,docType_s,abstract_s,structName_s");
    const data = await json(u);
    for (const d of data.response?.docs || []) {
      const title = clean(arr(d.title_s)[0]);
      const abstract = clean(arr(d.abstract_s).join(" "));
      if (!title || !relevant(`${title} ${abstract}`)) continue;
      const files = [...arr(d.fileMain_s), ...arr(d.files_s)].map(x => typeof x === "string" ? x : x?.url).filter(Boolean);
      for (const pdf of files) {
        if (found.has(pdf) || !(await verifyPdf(pdf))) continue;
        found.set(pdf, record({
          title, author: extractAuthors(d.authFullName_s),
          institution: extractAuthors(d.structName_s) || "HAL repository",
          year: d.producedDateY_i, language: arr(d.language_s)[0] || "und",
          source: "HAL", sourceUrl: arr(d.uri_s)[0] || pdf, pdfUrl: pdf,
          type: arr(d.docType_s)[0], abstract
        }));
        break;
      }
      if (found.size >= MAX_PER_SOURCE) break;
    }
    await sleep(250);
  }
  console.log(`HAL: ${found.size} PDF verified`);
  return [...found.values()];
}
function deepValues(obj, keyPattern, out = []) {
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj)) {
    if (keyPattern.test(k) && typeof v === "string") out.push(v);
    else if (v && typeof v === "object") deepValues(v, keyPattern, out);
  }
  return out;
}
async function openAire() {
  const found = new Map();
  for (const term of TERMS) {
    if (found.size >= MAX_PER_SOURCE) break;
    const u = new URL("https://api.openaire.eu/graph/v3/research-products");
    u.searchParams.set("search", term);
    u.searchParams.set("page", "1");
    u.searchParams.set("pageSize", "100");
    const data = await json(u);
    const records = data.results || data.result || data;
    const items = Array.isArray(records) ? records : (records.result || records.results || []);
    for (const item of items) {
      const title = clean(first(item.title, item.metadata?.title, item.mainTitle));
      const abstract = clean(first(item.description, item.metadata?.description, ""));
      if (!title || !relevant(`${title} ${abstract}`)) continue;
      const urls = [...deepValues(item, /^(url|uri|downloadurl|fulltexturl)$/i)];
      for (const pdf of [...new Set(urls)].filter(x => /^https:\/\//i.test(x))) {
        if (found.has(pdf) || !(await verifyPdf(pdf))) continue;
        const authors = item.authors || item.metadata?.creators || item.creator;
        found.set(pdf, record({
          title, author: extractAuthors(authors),
          institution: first(item.publisher, item.datasource?.name, "OpenAIRE Graph"),
          year: first(item.publicationDate, item.date), language: first(item.language, "und"),
          source: "OpenAIRE Graph", sourceUrl: first(item.id, item.url, pdf), pdfUrl: pdf,
          type: first(item.type, item.subtype), abstract
        }));
        break;
      }
      if (found.size >= MAX_PER_SOURCE) break;
    }
    await sleep(300);
  }
  console.log(`OpenAIRE: ${found.size} PDF verified`);
  return [...found.values()];
}

function catalogueRecord({ title, author, institution, year, language, source, sourceUrl, type, abstract }) {
  const c = classify(title, type, abstract);
  const url = first(sourceUrl, `https://search.crossref.org/?q=${encodeURIComponent(title)}`);
  return {
    id: uuidFrom(url), title: clean(title).slice(0, 1500),
    author: clean(author || "") || null,
    institution: clean(institution || source),
    degree_level: c.degree_level, category: c.category,
    publication_year: Number.isInteger(Number(year)) && Number(year) >= 1900 && Number(year) <= 2100 ? Number(year) : null,
    language: clean(language || "und").slice(0, 20),
    source_name: source, source_url: url, access_url: url,
    access_status: "catalogue_record",
    rights_note: "Notice bibliographique uniquement. Aucun PDF intégral vérifié; consulter la source pour les conditions d'accès et de réutilisation.",
    verification_note: "Métadonnées bibliographiques repérées; aucun fichier PDF direct vérifié.",
    is_published: false
  };
}

async function crossrefCatalogue() {
  const found = new Map();
  for (const term of TERMS) {
    if (found.size >= MAX_PER_SOURCE) break;
    for (let page = 0; page < 5 && found.size < MAX_PER_SOURCE; page++) {
      const u = new URL("https://api.crossref.org/works");
      u.searchParams.set("query", term);
      u.searchParams.set("rows", "100");
      u.searchParams.set("offset", String(page * 100));
      const data = await json(u);
      for (const w of data.message?.items || []) {
        const title = clean(arr(w.title)[0]);
        const abstract = clean(w.abstract || "");
        if (!title || !relevant(`${title} ${abstract}`)) continue;
        const doi = first(w.DOI);
        const url = first(w.URL, doi ? `https://doi.org/${doi}` : null);
        if (!url || found.has(url)) continue;
        const dateParts = w.published?.["date-parts"]?.[0] || w.created?.["date-parts"]?.[0] || [];
        const year = dateParts[0];
        const authors = (w.author || []).map(a => [a.given, a.family].filter(Boolean).join(" ")).filter(Boolean).join("; ");
        found.set(url, catalogueRecord({
          title, author: authors, institution: w.publisher || "Crossref",
          year, language: w.language || "und", source: "Crossref",
          sourceUrl: url, type: w.type, abstract
        }));
        if (found.size >= MAX_PER_SOURCE) break;
      }
      await sleep(150);
    }
  }
  console.log(`Crossref: ${found.size} catalogue records`);
  return [...found.values()];
}

async function main() {
  const started = Date.now();
  const results = await Promise.allSettled([openAlex(), hal(), openAire()]);
  const candidates = results.flatMap((r, i) => {
    if (r.status === "fulfilled") return r.value;
    console.error(["OpenAlex", "HAL", "OpenAIRE"][i], r.reason);
    return [];
  });
  let unique = [...new Map(candidates.map(r => [r.access_url, r])).values()];
  if (String(process.env.DEGREE_ONLY ?? "false").toLowerCase() === "true") {
    unique = unique.filter(r => ["Master", "Licence", "Doctorat"].includes(r.degree_level));
  }
  const maxTotal = Math.max(1, Number(process.env.MAX_TOTAL || 500));
  unique = unique.slice(0, maxTotal);
  const { data: existing, error } = await db.from("eritaj_academic_works").select("id,access_url,title").limit(10000);
  if (error) throw new Error("Cannot read staging academic table: " + error.message);
  const ids = new Set((existing || []).map(x => x.id).filter(Boolean));
  const urls = new Set((existing || []).map(x => x.access_url).filter(Boolean));
  const titles = new Set((existing || []).map(x => clean(x.title).toLowerCase()));
  const additions = [];
  let idDuplicatesSkipped = 0;
  for (const r of unique) {
    const title = clean(r.title).toLowerCase();
    if (ids.has(r.id)) { idDuplicatesSkipped++; continue; }
    if (urls.has(r.access_url) || titles.has(title)) continue;
    ids.add(r.id);
    urls.add(r.access_url);
    titles.add(title);
    additions.push(r);
  }
  console.log(JSON.stringify({
    sources: { openalex: results[0].status, hal: results[1].status, openaire: results[2].status },
    verified_pdf_candidates: unique.filter(r => r.access_status === "full_text_pdf").length, degree_levels: ["Master", "Licence", "Doctorat"], max_total: maxTotal, catalogue_candidates: 0, duplicates_skipped: unique.length - additions.length, id_duplicates_skipped: idDuplicatesSkipped,
    ready_to_insert: additions.length, dry_run: DRY_RUN,
    published: 0, target: "10,000 total relevant records"
  }, null, 2));
  if (!DRY_RUN && additions.length) {
    for (let i = 0; i < additions.length; i += 50) {
      const batch = additions.slice(i, i + 50);
      const { error: insertError } = await db.from("eritaj_academic_works").insert(batch);
      if (insertError) throw new Error("Staging insert failed: " + insertError.message);
      console.log(`Staging insert: ${Math.min(i + batch.length, additions.length)}/${additions.length}`);
    }
  }
  console.log(`Completed in ${Math.round((Date.now() - started) / 1000)}s`);
}
await main();
