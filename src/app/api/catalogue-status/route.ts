import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const revalidate = 0;

export async function GET() {
  try {
    const supabase = createAdminSupabaseClient();
    const count = async (table: string, filters: Array<[string, string, string | boolean]> = []) => {
      let query = supabase.from(table).select("id", { count: "exact", head: true });
      for (const [column, operator, value] of filters) {
        if (operator === "eq") query = query.eq(column, value);
      }
      const result = await query;
      if (result.error) throw result.error;
      return result.count ?? 0;
    };

    const [
      tchalaTotal, tchalaVerified, tchalaRightsPending, tchalaPublished,
      bacTotal, bacFileVerified, bacCatalogueVerified, bacPublished,
      heritageWorksTotal, heritageWorksPublished,
      heritageLegalTotal, heritageLegalPublished,
      heritageResourcesTotal, heritageResourcesPublished
    ] = await Promise.all([
      count("tchala_ueh_exams"),
      count("tchala_ueh_exams", [["verification_status", "eq", "verified"]]),
      count("tchala_ueh_exams", [["rights_status", "eq", "pending_review"]]),
      count("tchala_ueh_exams", [["is_published", "eq", true]]),
      count("baccalaureat_exams"),
      count("baccalaureat_exams", [["verification_status", "eq", "file_verified"]]),
      count("baccalaureat_exams", [["verification_status", "eq", "catalogue_verified"]]),
      count("baccalaureat_exams", [["is_published", "eq", true]]),
      count("eritaj_academic_works"),
      count("eritaj_academic_works", [["is_published", "eq", true]]),
      count("eritaj_legal_texts"),
      count("eritaj_legal_texts", [["is_published", "eq", true]]),
      count("eritaj_resources"),
      count("eritaj_resources", [["is_published", "eq", true]])
    ]);

    return NextResponse.json({
      tchala: { total: tchalaTotal, verified: tchalaVerified, rightsPending: tchalaRightsPending, published: tchalaPublished },
      baccalaureat: { total: bacTotal, fileVerified: bacFileVerified, catalogueVerified: bacCatalogueVerified, published: bacPublished },
      heritage: {
        academicTotal: heritageWorksTotal,
        academicPublished: heritageWorksPublished,
        legalTotal: heritageLegalTotal,
        legalPublished: heritageLegalPublished,
        resourcesTotal: heritageResourcesTotal,
        resourcesPublished: heritageResourcesPublished
      }
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("SYNORA catalogue status:", error);
    return NextResponse.json({ error: "Les indicateurs du catalogue sont momentanément indisponibles." }, { status: 503 });
  }
}
