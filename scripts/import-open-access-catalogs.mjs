/**
 * SYNORA DIGITAL — importateur de métadonnées et de liens PDF autorisés.
 *
 * Les fichiers restent hébergés par leurs bibliothèques d'origine.
 * Aucun PDF n'est téléchargé, copié ou réhébergé.
 *
 * Variables requises:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Exécution:
 *   npm run catalog:import
 *
 * Options:
 *   MAX_PAGES=30000 BATCH_SIZE=100 npm run catalog:import
 *   DRY_RUN=false npm run catalog:import  (écrit dans Supabase; par défaut, simulation uniquement)
 */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const BASE = "https://www.classiques.uqam.ca";
const MAX_PAGES = Number(process.env.MAX_PAGES || 30000);
const BATCH_SIZE = Number(process.env.BATCH_SIZE || 100);
const CONCURRENCY = Number(process.env.CRAWL_CONCURRENCY || 6);
const DRY_RUN = process.env.DRY_RUN !== "false";
const UA = "SYNORA-Digital/1.0 (open-access catalogue indexer)";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont obligatoires.");
}
const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const HTML_ENTITIES = {
  amp: "&", quot: '"', apos: "'", nbsp: " ", lt: "<", gt: ">",
  Eacute: "É", eacute: "é", Egrave: "È", egrave: "è", Ecirc: "Ê", ecirc: "ê",
  Euml: "Ë", euml: "ë", Agrave: "À", agrave: "à", Aacute: "Á", aacute: "á",
  Acirc: "Â", acirc: "â", Auml: "Ä", auml: "ä", Ccedil: "Ç", ccedil: "ç",
  Iacute: "Í", iacute: "í", Icirc: "Î", icirc: "î", Iuml: "Ï", iuml: "ï",
  Oacute: "Ó", oacute: "ó", Ocirc: "Ô", ocirc: "ô", Ouml: "Ö", ouml: "ö",
  Uacute: "Ú", uacute: "ú", Ucirc: "Û", ucirc: "û", Uuml: "Ü", uuml: "ü",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", laquo: "«", raquo: "»",
  ndash: "–", mdash: "—", hellip: "…", oelig: "œ", OElig: "Œ", bull: "•",
  copy: "©", reg: "®", trade: "™", euro: "€", deg: "°", para: "¶"
};
const decode = (value) => value.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, code) => {
  if (code[0] === "#") {
    const point = code[1]?.toLowerCase() === "x"
      ? Number.parseInt(code.slice(2), 16)
      : Number.parseInt(code.slice(1), 10);
    return Number.isFinite(point) && point > 0 && point <= 0x10ffff
      ? String.fromCodePoint(point) : entity;
  }
  return HTML_ENTITIES[code] ?? entity;
});

function plain(html) {
  return decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}
function anchors(html, base) {
  const out = [];
  const re = /<a\b([^>]*?)href\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      const url = new URL(decode(m[2]), base);
      if (url.protocol === "https:" && !url.hash) out.push({ url: url.href, text: plain(m[4]) });
    } catch {}
  }
  return out;
}
function stableId(url) {
  const hex = createHash("sha256").update(url).digest("hex").slice(0, 32).split("");
  hex[12] = "5";
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const h = hex.join("");
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
async function get(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, "Accept": "text/html,application/json,text/tab-separated-values,*/*" },
    signal: AbortSignal.timeout(20000),
    redirect: "follow"
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return { response, body: await response.text() };
}
async function verifyPdf(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    // Verify the actual PDF signature without downloading the complete document.
    const response = await fetch(u, {
      method: "GET", redirect: "follow",
      headers: { "User-Agent": UA, "Range": "bytes=0-7" },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok && response.status !== 206) return false;
    const finalUrl = response.url ? new URL(response.url) : u;
    if (finalUrl.protocol !== "https:") {
      await response.body?.cancel().catch(() => {});
      return false;
    }
    const reader = response.body?.getReader();
    if (!reader) return false;
    const { value } = await reader.read();
    await reader.cancel().catch(() => {});
    return Boolean(value && value.length >= 5 && Buffer.from(value).subarray(0, 5).toString("ascii") === "%PDF-");
  } catch { return false; }
}
function record({ title, authors = [], year = null, language = "fr", subjects = [], source, pageUrl, pdfUrl, rightsNote, rightsStatus = "rights_unverified" }) {
  return {
    id: stableId(pdfUrl),
    title: title.slice(0, 1000),
    authors: authors.filter(Boolean).slice(0, 20),
    publication_year: year && Number.isFinite(Number(year)) ? Number(year) : null,
    language,
    subjects: subjects.filter(Boolean).slice(0, 20),
    document_type: "book",
    source_name: source,
    source_url: pageUrl,
    access_url: pdfUrl,
    rights_status: rightsStatus,
    rights_note: rightsNote,
    is_published: true
  };
}
function extractTitle(html, fallback) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? plain(m[1]).replace(/\s*[|–-]\s*Les Classiques.*$/i, "").trim() : fallback;
}
function getPdfLinks(html, base) {
  return anchors(html, base).filter((a) =>
    /\.pdf(?:$|[?#])/i.test(a.url) && /pdf|télécharger|telecharger/i.test(a.text)
  );
}

async function mapLimit(items, limit, fn) {
  const results = [];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try { results[index] = await fn(items[index], index); }
      catch { results[index] = null; }
    }
  }));
  return results.filter(Boolean);
}

async function importClassiques() {
  console.log("Source 1/3 — Les Classiques des sciences sociales");
  const sections = [
    "classiques", "contemporains", "methodologie", "sciences_nature",
    "developpement", "collection_documents", "desintegration_regions", "histoire_slsj"
  ];
  const indexUrls = sections.map((section) => `${BASE}/${section}/`);
  const authorPages = new Set();
  for (const indexUrl of indexUrls) {
    try {
      const { body } = await get(indexUrl);
      for (const a of anchors(body, indexUrl)) {
        const u = new URL(a.url);
        if (u.hostname.endsWith("uqam.ca") && u.pathname.endsWith(".html") &&
            !/inter\/|ajouts\/|plan_site|recherche/i.test(u.pathname)) authorPages.add(u.href);
      }
    } catch (e) { console.warn("Index ignoré:", indexUrl, String(e)); }
  }
  console.log("Pages d'auteurs/collections détectées:", authorPages.size);

  const titlePages = new Set();
  const authors = [...authorPages].slice(0, MAX_PAGES);
  const authorResults = await mapLimit(authors, CONCURRENCY, async (url) => {
    const { body } = await get(url);
    for (const a of anchors(body, url)) {
      const u = new URL(a.url);
      if (u.hostname.endsWith("uqam.ca") && u.pathname.endsWith(".html") &&
          u.href !== url && !/inter\/|plan_site|recherche/i.test(u.pathname)) titlePages.add(u.href);
    }
    return true;
  });
  console.log("Pages de notices de livres détectées:", titlePages.size, "sur", authorResults.length, "pages d'auteurs lues");

  const candidates = [...titlePages].slice(0, Math.max(0, MAX_PAGES - authors.length));
  const rows = await mapLimit(candidates, CONCURRENCY, async (pageUrl) => {
    const { body } = await get(pageUrl);
    const links = getPdfLinks(body, pageUrl);
    const selected = links.find((a) => /pdf-texte|format pdf|pdf texte/i.test(a.text)) || links[0];
    if (!selected || !(await verifyPdf(selected.url))) return null;
    const title = extractTitle(body, plain(selected.text) || pageUrl.split("/").at(-1));
    const authorMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const author = authorMatch ? plain(authorMatch[1]).split(/[|–-]/)[0].trim() : "";
    return record({
      title, authors: author ? [author] : [], source: "Les Classiques des sciences sociales",
      pageUrl, pdfUrl: selected.url,
      rightsStatus: "free_access_authorized",
      rightsNote: "Lien PDF direct hébergé par Les Classiques des sciences sociales. Consultation personnelle et intellectuelle selon la politique de la source; SYNORA ne copie ni ne réhéberge le fichier."
    });
  });
  console.log("PDF directs vérifiés — Les Classiques:", rows.length);
  return rows;
}

function parseTsv(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = lines[0].split("\t").map((s) => s.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const cells = line.split("\t");
    return Object.fromEntries(headers.map((h, i) => [h, decode(cells[i] || "").trim()]));
  });
}
function firstValue(row, patterns) {
  for (const [key, value] of Object.entries(row)) {
    if (patterns.some((p) => p.test(key)) && value) return value;
  }
  return "";
}
async function importDoab() {
  console.log("Source 2/3 — DOAB (export des livres avec URL de téléchargement)");
  const feed = "https://memo.doabooks.org/file/oapen/DOAB_KBART_books_with_download_url.tsv";
  const { body } = await get(feed);
  const data = parseTsv(body);
  console.log("Notices DOAB dans l'export:", data.length);
  const candidates = [];
  for (const row of data) {
    const title = firstValue(row, [/^title$/]);
    const download = firstValue(row, [/download.*url/, /pdf.*url/, /^url$/]);
    if (!title || !download) continue;
    let pdfUrl;
    try { pdfUrl = new URL(download).href; } catch { continue; }
    candidates.push({ row, title, pdfUrl });
  }
  const rows = await mapLimit(candidates, 10, async ({ row, title, pdfUrl }) => {
    if (!/\.pdf(?:$|[?#])/i.test(pdfUrl) || !(await verifyPdf(pdfUrl))) return null;
    const pageUrl = firstValue(row, [/landing/, /record/, /book.*url/, /doi/]) || pdfUrl;
    const authorText = firstValue(row, [/^author/, /creator/]);
    const yearText = firstValue(row, [/publication.*date/, /^date$/]);
    const year = yearText.match(/\b(1[5-9]\d{2}|20\d{2})\b/)?.[0] || null;
    const license = firstValue(row, [/license/, /licence/]);
    return record({
      title, authors: authorText ? authorText.split(/\s*;\s*/) : [],
      year, language: firstValue(row, [/language/]) || null,
      subjects: firstValue(row, [/subject/, /keyword/]).split(/\s*;\s*/),
      source: "DOAB", pageUrl, pdfUrl,
      rightsStatus: license ? "open_access_licensed" : "rights_unverified",
      rightsNote: license
        ? `Licence déclarée dans la notice DOAB : ${license}. Consulter la notice de l'éditeur pour les conditions exactes.`
        : "PDF direct listé par DOAB, mais licence non identifiée dans l'export utilisé. Vérifier les droits avant toute réutilisation."
    });
  });
  console.log("PDF directs vérifiés — DOAB:", rows.length);
  return rows;
}


async function importOpenEditionBooks() {
  console.log("Source 3/3 — OpenEdition Books (OAI-PMH, PDF directs)");
  const endpoint = "https://metadata.openedition.org/oai";
  const records = [];
  let token = "";
  let page = 0;
  const maxOaiPages = Number(process.env.MAX_OAI_PAGES || 300);
  do {
    const url = token
      ? `${endpoint}?verb=ListRecords&resumptionToken=${encodeURIComponent(token)}`
      : `${endpoint}?verb=ListRecords&metadataPrefix=oai_openaire&set=books`;
    const { body } = await get(url);
    const chunks = body.match(/<record\b[\s\S]*?<\/record>/gi) || [];
    for (const xml of chunks) {
      const getTag = (tag, scope = xml) => {
        const re = new RegExp(`<${tag}\\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
        const m = scope.match(re);
        return m ? plain(m[1]) : "";
      };
      const title = getTag("datacite:title");
      if (!title) continue;
      if (/<oaire:citationTitle\b/i.test(xml)) continue;
      const rights = getTag("datacite:rights").toLowerCase();
      const licenseMatch = xml.match(/<oaire:licenseCondition\b([^>]*)>([\s\S]*?)<\/oaire:licenseCondition>/i);
      const license = licenseMatch ? plain(licenseMatch[2]) : "";
      if (!/open access|public domain|cc[- ]?by|creative commons|cc0/i.test(`${rights} ${license}`)) continue;
      const files = [...xml.matchAll(/<oaire:file\b([^>]*)>([\s\S]*?)<\/oaire:file>/gi)];
      const pdfMatch = files.find((m) => /application\/pdf/i.test(m[1]) && /fulltext/i.test(m[1]));
      if (!pdfMatch) continue;
      const pdfUrl = plain(pdfMatch[2]).trim();
      if (!/^https:\/\//i.test(pdfUrl)) continue;
      const handle = getTag("datacite:identifier");
      const pageMatch = files.find((m) => /text\/html/i.test(m[1]));
      const pageUrl = pageMatch ? plain(pageMatch[2]).trim() : `https://hdl.handle.net/${handle}`;
      const creators = [...xml.matchAll(/<datacite:creator\b[^>]*>([\s\S]*?)<\/datacite:creator>/gi)]
        .map((m) => {
          const name = m[1].match(/<datacite:creatorName\b[^>]*>([\s\S]*?)<\/datacite:creatorName>/i);
          return name ? plain(name[1]) : "";
        }).filter(Boolean);
      const yearText = xml.match(/<datacite:date\b[^>]*dateType=["']Issued["'][^>]*>([\s\S]*?)<\/datacite:date>/i)?.[1] || "";
      const year = plain(yearText).match(/\b(1[5-9]\d{2}|20\d{2})\b/)?.[0] || null;
      const language = getTag("dc:language") || "fr";
      const subjects = [...xml.matchAll(/<datacite:subject\b[^>]*>([\s\S]*?)<\/datacite:subject>/gi)]
        .map((m) => plain(m[1])).filter(Boolean);
      records.push({ title, authors: creators, year, language, subjects, source: "OpenEdition Books", pageUrl, pdfUrl, license });
    }
    const tokenMatch = body.match(/<resumptionToken\b[^>]*>([\s\S]*?)<\/resumptionToken>/i);
    token = tokenMatch ? plain(tokenMatch[1]) : "";
    page += 1;
    console.log(`OpenEdition pages: ${page} | notices candidates: ${records.length}`);
    if (token) await sleep(250);
  } while (token && page < maxOaiPages);

  const verified = await mapLimit(records, 8, async (item) => {
    if (!(await verifyPdf(item.pdfUrl))) return null;
    return record({
      title: item.title, authors: item.authors, year: item.year,
      language: item.language, subjects: item.subjects,
      source: item.source, pageUrl: item.pageUrl, pdfUrl: item.pdfUrl,
      rightsStatus: "open_access_licensed",
      rightsNote: `OpenEdition Books — accès ouvert déclaré dans la notice OAI-PMH${item.license ? `; licence : ${item.license}` : ""}. Le PDF reste hébergé par l'éditeur.`
    });
  });
  console.log("PDF directs vérifiés — OpenEdition Books:", verified.length);
  return verified;
}

async function save(rows) {
  const unique = [...new Map(rows.map((row) => [row.id, row])).values()];
  let saved = 0;
  let added = 0;
  let updated = 0;
  const before = await supabase.from("books").select("id", { count: "exact", head: true }).eq("is_published", true);
  if (before.error) throw new Error("Impossible de compter le catalogue avant import: " + before.error.message);

  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    const batch = unique.slice(i, i + BATCH_SIZE);
    const { data: existing, error: lookupError } = await supabase
      .from("books").select("id,is_published").in("id", batch.map((row) => row.id));
    if (lookupError) throw new Error("Vérification des doublons Supabase: " + lookupError.message);
    const existingPublishedIds = new Set((existing ?? []).filter((row) => row.is_published === true).map((row) => row.id));
    const newRows = batch.filter((row) => !existingPublishedIds.has(row.id));
    const newCount = newRows.length;
    for (const row of newRows) {
      console.log("NOUVEAU_CANDIDAT " + JSON.stringify({
        title: row.title,
        authors: row.authors,
        source_name: row.source_name,
        access_url: row.access_url,
        source_url: row.source_url
      }));
    }

    if (!DRY_RUN) {
      const { error } = await supabase.from("books").upsert(batch, { onConflict: "id" });
      if (error) throw new Error("Supabase: " + error.message);
    }
    added += newCount;
    updated += batch.length - newCount;
    saved += batch.length;
    console.log(`Préparation import: ${saved}/${unique.length} | nouveaux: ${added} | déjà présents: ${updated}`);
  }

  const afterResult = DRY_RUN
    ? { count: before.count, error: null }
    : await supabase.from("books").select("id", { count: "exact", head: true }).eq("is_published", true);
  if (afterResult.error) throw new Error("Impossible de compter le catalogue après import: " + afterResult.error.message);
  return {
    discovered: rows.length, unique: unique.length,
    saved: DRY_RUN ? 0 : saved,
    newRecords: added, existingRecords: updated,
    catalogueBefore: before.count, catalogueAfter: afterResult.count,
    dryRun: DRY_RUN
  };
}

const started = Date.now();
const [classiques, doab, openedition] = await Promise.all([
  importClassiques().catch((e) => { console.error("Classiques échoué:", e); return []; }),
  importDoab().catch((e) => { console.error("DOAB échoué:", e); return []; }),
  importOpenEditionBooks().catch((e) => { console.error("OpenEdition échoué:", e); return []; })
]);
const result = await save([...classiques, ...doab, ...openedition]);
console.log("\nBILAN IMPORT", JSON.stringify({
  ...result,
  classiques: classiques.length,
  doab: doab.length,
  openedition: openedition.length,
  targetTotal: 10000,
  remainingToTarget: Math.max(0, 10000 - (Number(result.catalogueBefore || 0) + result.newRecords)),
  elapsedSeconds: Math.round((Date.now() - started) / 1000)
}, null, 2));
