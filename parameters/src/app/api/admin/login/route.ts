import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient, isAllowedOwner } from "@/lib/admin";
import { createAdminSession } from "@/lib/admin-session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const secret = process.env.SYNORA_ADMIN_ACCESS_CODE || "";
  if (secret.length < 12 || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Configuration serveur incomplète. Vérifiez le code secret et les paramètres serveur." }, { status: 503 });
  }
  const body = await request.json().catch(() => null) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const supplied = createHmac("sha256", "synora-central-admin-login").update(code).digest();
  const expected = createHmac("sha256", "synora-central-admin-login").update(secret).digest();
  if (!code || code.length > 256 || !timingSafeEqual(supplied, expected)) {
    await new Promise(resolve => setTimeout(resolve, 800));
    return NextResponse.json({ error: "Code secret incorrect." }, { status: 401 });
  }

  const allowedEmails = (process.env.PARAMETERS_OWNER_EMAILS || "")
    .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  if (!allowedEmails.length) {
    return NextResponse.json({ error: "Aucun compte administrateur n’est configuré côté serveur." }, { status: 503 });
  }

  const db = createServiceRoleClient();
  let selected: { id: string; email: string } | null = null;
  for (let page = 1; page <= 20 && !selected; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 500 });
    if (error) return NextResponse.json({ error: "Vérification du compte administrateur impossible." }, { status: 503 });
    for (const candidate of data.users) {
      const email = candidate.email?.trim().toLowerCase() || "";
      if (!email || !allowedEmails.includes(email)) continue;
      const { data: profile, error: profileError } = await db.from("profiles").select("role").eq("id", candidate.id).maybeSingle();
      if (!profileError && profile && ["owner", "admin"].includes(String(profile.role))) {
        selected = { id: candidate.id, email };
        break;
      }
    }
    if (data.users.length < 500) break;
  }
  if (!selected) return NextResponse.json({ error: "Aucun compte autorisé avec un rôle administrateur n’a été trouvé." }, { status: 403 });

  await createAdminSession(selected.email, selected.id);
  return NextResponse.json({ success: true });
}
