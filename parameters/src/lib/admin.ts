import "server-only";
import { createClient } from "@supabase/supabase-js";

export function isAllowedOwner(email?: string | null) {
  if (!email) return false;
  const allowed = (process.env.PARAMETERS_OWNER_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Connexion serveur à la base SYNORA non configurée.");

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { "X-Client-Info": "synora-parameters-control-center" } },
  });
}
