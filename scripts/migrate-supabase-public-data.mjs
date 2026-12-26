import { createClient } from "@supabase/supabase-js";

const stagingUrl = process.env.STAGING_SUPABASE_URL;
const stagingKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY;
const productionUrl = process.env.PRODUCTION_SUPABASE_URL;
const productionKey = process.env.PRODUCTION_SUPABASE_SERVICE_ROLE_KEY;

if (!stagingUrl || !stagingKey || !productionUrl || !productionKey) {
  throw new Error(
    "Variables requises: STAGING_SUPABASE_URL, STAGING_SUPABASE_SERVICE_ROLE_KEY, PRODUCTION_SUPABASE_URL, PRODUCTION_SUPABASE_SERVICE_ROLE_KEY"
  );
}

const staging = createClient(stagingUrl, stagingKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const production = createClient(productionUrl, productionKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const tables = [
  "library_categories",
  "library_disciplines",
  "book_disciplines",
  "eritaj_resources",
  "eritaj_legal_texts",
  "eritaj_academic_works",
  "tchala_ueh_public_catalog",
  "tchala_ueh_member_catalog",
  "baccalaureat_resources",
  "baccalaureat_exams",
  "baccalaureat_public_catalog",
  "baccalaureat_member_catalog",
  "announcements",
  "donation_campaigns",
  "user_feedback"
];

async function tableExists(client, table) {
  const { error } = await client.from(table).select("*").limit(1);
  return !error || error.code !== "PGRST205";
}

async function migrateTable(table) {
  if (!(await tableExists(production, table))) {
    return { table, skipped: "table absente en production" };
  }

  let offset = 0;
  let imported = 0;

  while (true) {
    const { data, error } = await staging
      .from(table)
      .select("*")
      .range(offset, offset + 499);

    if (error) {
      if (error.code === "PGRST205") {
        return { table, skipped: "table absente en staging" };
      }
      throw new Error(`${table}: ${error.message}`);
    }

    if (!data?.length) break;

    let query = production.from(table).insert(data);
    if (table === "book_disciplines") {
      query = production
        .from(table)
        .upsert(data, { onConflict: "book_id,discipline_id" });
    } else if (data[0]?.id) {
      query = production.from(table).upsert(data, { onConflict: "id" });
    } else if (data[0]?.source_document_id) {
      query = production
        .from(table)
        .upsert(data, { onConflict: "source_document_id" });
    }

    const { error: writeError } = await query;
    if (writeError) {
      throw new Error(`${table}: ${writeError.message}`);
    }

    imported += data.length;
    offset += data.length;
    if (data.length < 500) break;
  }

  return { table, imported };
}

const report = [];
for (const table of tables) {
  try {
    report.push(await migrateTable(table));
  } catch (error) {
    report.push({ table, error: error instanceof Error ? error.message : String(error) });
  }
}

console.log(JSON.stringify(report, null, 2));
