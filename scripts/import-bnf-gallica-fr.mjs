/**
 * SYNORA DIGITAL — récolte de livres français en domaine public depuis Gallica.
 *
 * Source officielle : entrepôt OAI-NUM de la Bibliothèque nationale de France.
 * Ce script ne télécharge et ne réhéberge aucun PDF.
 *
 * Lancement :
 *   node scripts/import-bnf-gallica-fr.mjs
 *
 * Par défaut, le script produit un rapport JSON local (mode simulation).
 * Pour insérer les nouvelles notices dans la base STAGING uniquement :
 *   IMPORT_TO_SUPABASE=true node scripts/import-bnf-gallica-fr.mjs
 *
 * Variables nécessaires uniquement pour l'import :
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Réglages :
 *   MAX_RECORDS=300
 *   MAX_PAGES=20
 *   OAI_ENDPOINT=http://oai.bnf.fr/oai2/OAIHandler
 */
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const ENDPOINT = process.env.OAI_ENDPOINT || "http://oai.bnf.fr/oai2/OAIHandler";
const MAX_RECORDS = Math.max(1, Number(process.env.MAX_RECORDS || 300));
const MAX_PAGES = Math.max(1, Number(process.env.MAX_PAGES || 20));
const IMPORT = process.env.IMPORT_TO_SUPABASE === "true";
const UA = "SYNORA-Digital/1.0 (French public-domain book catalogue; contact: synora)";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function decodeXml(value = "") {
  return value
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function tagValues(xml, localName) {
  const escaped = localName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp("<(?:[\\w.-]+:)?" + escaped + "\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?" + escaped + "\\s*>", "gi");
  return [...xml.matchAll(re)].map((m) => decodeXml(m[1].replace(/<[^>]+>/g, " ").trim())).filter(Boolean);
}
function clean(value = "") {
  return value.replace(/\s+/g, " ").trim();
}
function stableId(value) {
  const hex = createHash("sha256").update(value).digest("hex").slice(0, 32).split("");
  hex[12] = "5";
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const h = hex.join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
async function fetchXml(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/xml,text/xml,*/*" },
    signal: AbortSignal.timeout(45000),
    redirect: "follow"
  });
  if (!response.ok) throw new Error(`OAI HTTP ${response.status}: ${url}`);
  return response.text();
}
async function verifyPdf(url) {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Range: "bytes=0-7" },
      signal: AbortSignal.timeout(20000),
      redirect: "follow"
    });
    if (!(response.ok || response.status === 206) || !response.body) {
      await response.body?.cancel();
      return false;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (size < 5) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
    await reader.cancel();
    const first = new Uint8Array(Math.min(size, 5));
    let offset = 0;
    for (const chunk of chunks) {
      const take = Math.min(chunk.length, first.length - offset);
      first.set(chunk.slice(0, take), offset);
      offset += take;
      if (offset >= first.length) break;
    }
    return new TextDecoder().decode(first) === "%PDF-";
  } catch {
    return false;
  }
}
function parseRecord(xml) {
  const header = xml.match(/<header\b[^>]*>([\s\S]*?)<\/header>/i)?.[1] || "";
  const metadata = xml.match(/<metadata\b[^>]*>([\s\S]*?)<\/metadata>/i)?.[1] || "";
  if (!metadata || /<header[^>]*status=["']deleted["']/.test(xml)) return null;

  const titles = tagValues(metadata, "title");
  const creators = tagValues(metadata, "creator");
  const subjects = tagValues(metadata, "subject");
  const identifiers = tagValues(metadata, "identifier");
  const rights = tagValues(metadata, "rights");
  const formats = tagValues(metadata, "format");
  const types = tagValues(metadata, "type");
  const languages = tagValues(metadata, "language");
  const dates = tagValues(metadata, "date");
  const publishers = tagValues(metadata, "publisher");
  const descriptions = tagValues(metadata, "description");

  const languageIsFrench = languages.some((v) => /^(fre|fra|français|french)$/i.test(v.trim()));
  if (!languageIsFrench) return null;
  const isMonograph = types.some((v) => /monographie imprimée|printed monograph|monograph/i.test(v));
  if (!isMonograph) return null;
  const isPublicDomain = rights.some((v) => /domaine public|public domain/i.test(v));
  if (!isPublicDomain) return null;
  if (!formats.some((v) => /application\/pdf|pdf/i.test(v))) return null;

  const arkValue = identifiers.find((v) => /ark:\/12148\//i.test(v)) || "";
  const ark = arkValue.match(/ark:\/12148\/[A-Za-z0-9]+/i)?.[0];
  if (!ark || !titles[0]) return null;
  const sourceUrl = `https://gallica.bnf.fr/${ark}`;
  const accessUrl = `${sourceUrl}.pdf`;
  const yearMatch = dates.join(" ").match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return {
    id: stableId(accessUrl),
    title: clean(titles[0]).slice(0, 1000),
    authors: creators.map(clean).filter(Boolean).slice(0, 20),
    publisher: publishers[0] || "Bibliothèque nationale de France / Gallica",
    publication_year: yearMatch ? Number(yearMatch[0]) : null,
    language: "French",
    subjects: subjects.map(clean).filter(Boolean).slice(0, 20),
    description: descriptions[0] ? clean(descriptions[0]).slice(0, 5000) : null,
    document_type: "book",
    source_name: "Gallica – BnF (OAI-NUM)",
    source_url: sourceUrl,
    access_url: accessUrl,
    rights_status: "public_domain",
    rights_note: "La notice OAI-NUM indique « domaine public ». Métadonnées BnF sous Licence Ouverte; consulter la fiche Gallica pour les conditions particulières des éventuels éléments tiers. PDF hébergé par Gallica, non copié par SYNORA.",
    is_published: false
  };
}
async function harvest() {
  let token = "";
  let page = 0;
  const records = [];
  while (page < MAX_PAGES && records.length < MAX_RECORDS) {
    const url = new URL(ENDPOINT);
    if (token) {
      url.searchParams.set("verb", "ListRecords");
      url.searchParams.set("resumptionToken", token);
    } else {
      url.searchParams.set("verb", "ListRecords");
      url.searchParams.set("metadataPrefix", "oai_dc");
      url.searchParams.set("set", "gallica:typedoc:monographies");
    }
    const xml = await fetchXml(url);
    if (/<error\b/i.test(xml)) {
      const message = xml.match(/<error[^>]*>([\s\S]*?)<\/error>/i)?.[1] || "OAI-PMH error";
      throw new Error(decodeXml(message.replace(/<[^>]+>/g, " ")));
    }
    const blocks = [...xml.matchAll(/<record\b[^>]*>[\s\S]*?<\/record>/gi)].map((m) => m[0]);
    for (const block of blocks) {
      const row = parseRecord(block);
      if (!row) continue;
      if (await verifyPdf(row.access_url)) records.push(row);
      if (records.length >= MAX_RECORDS) break;
    }
    token = decodeXml(xml.match(/<resumptionToken\b[^>]*>([\s\S]*?)<\/resumptionToken>/i)?.[1] || "").trim();
    page += 1;
    console.log(`Page OAI ${page}: ${blocks.length} notices lues; ${records.length} PDF français en domaine public vérifiés.`);
    if (!token) break;
    await sleep(700);
  }
  return [...new Map(records.map((row) => [row.access_url, row])).values()];
}
async function importStaging(rows) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes; aucun import effectué.");
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const pending = [];
  for (let i = 0; i < rows.length; i += 50) {
    const batch = rows.slice(i, i + 50);
    const ids = batch.map((r) => r.id);
    const urls = batch.map((r) => r.access_url);
    const [byId, byUrl] = await Promise.all([
      supabase.from("books").select("id").in("id", ids),
      supabase.from("books").select("access_url").in("access_url", urls)
    ]);
    if (byId.error) throw byId.error;
    if (byUrl.error) throw byUrl.error;
    const existingIds = new Set((byId.data || []).map((r) => r.id));
    const existingUrls = new Set((byUrl.data || []).map((r) => r.access_url));
    pending.push(...batch.filter((r) => !existingIds.has(r.id) && !existingUrls.has(r.access_url)));
  }
  for (let i = 0; i < pending.length; i += 50) {
    const { error } = await supabase.from("books").insert(pending.slice(i, i + 50));
    if (error) throw error;
  }
  return { discovered: rows.length, inserted: pending.length, alreadyPresent: rows.length - pending.length };
}

const rows = await harvest();
await writeFile("gallica-livres-francais.json", JSON.stringify(rows, null, 2), "utf8");
console.log(`Récolte terminée : ${rows.length} PDF français en domaine public vérifiés.`);
if (IMPORT) {
  const result = await importStaging(rows);
  console.log("IMPORT STAGING :", JSON.stringify(result, null, 2));
} else {
  console.log("Simulation uniquement. Pour insérer dans STAGING, relancer avec IMPORT_TO_SUPABASE=true.");
}
