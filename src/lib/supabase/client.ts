import { createBrowserClient } from "@supabase/ssr";
import { SYNORA_SUPABASE_ANON_KEY, SYNORA_SUPABASE_URL } from "./config";

export function createClient() {
  return createBrowserClient(SYNORA_SUPABASE_URL, SYNORA_SUPABASE_ANON_KEY);
}
