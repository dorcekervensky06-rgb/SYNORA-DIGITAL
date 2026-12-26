import { createClient } from "@supabase/supabase-js";
import { SYNORA_SUPABASE_URL } from "./config";

export function createAdminSupabaseClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error("La configuration serveur de l’administration est incomplète.");
  }

  return createClient(SYNORA_SUPABASE_URL, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false
    },
    global: {
      headers: { "X-Client-Info": "synora-admin-api" }
    }
  });
}
