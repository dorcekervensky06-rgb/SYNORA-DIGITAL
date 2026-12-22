import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createServiceRoleClient, isAllowedOwner } from "@/lib/admin";
import { setAdminSecondFactor } from "@/lib/admin-second-factor";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });

  const auth = await createSupabaseServerClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user || !isAllowedOwner(user.email)) return NextResponse.json({ error: "Connectez-vous d’abord avec votre e-mail autorisé." }, { status: 401 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 503 });

  const db = createServiceRoleClient();
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile || !["owner", "admin"].includes(String(profile.role))) return NextResponse.json({ error: "Droits administrateur requis." }, { status: 403 });

  const secret = process.env.PARAMETERS_ADMIN_ACCESS_CODE || "";
  if (secret.length < 12) return NextResponse.json({ error: "Le code secret administrateur n’est pas configuré dans Netlify (12 caractères minimum)." }, { status: 503 });
  const body = await request.json().catch(() => null) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const supplied = createHmac("sha256", "synora-admin-code-check").update(code).digest();
  const expected = createHmac("sha256", "synora-admin-code-check").update(secret).digest();
  if (code.length > 256 || !timingSafeEqual(supplied, expected)) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return NextResponse.json({ error: "Code secret incorrect." }, { status: 401 });
  }

  const response = NextResponse.json({ success: true });
  setAdminSecondFactor(response, user.id);
  return response;
}
