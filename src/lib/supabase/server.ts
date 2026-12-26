import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SYNORA_SUPABASE_ANON_KEY, SYNORA_SUPABASE_URL } from "./config";

type CookieOptions = {
  domain?: string;
  path?: string;
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  sameSite?: boolean | "lax" | "strict" | "none";
  secure?: boolean;
  priority?: "low" | "medium" | "high";
  partitioned?: boolean;
};

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SYNORA_SUPABASE_URL, SYNORA_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: {
          name: string;
          value: string;
          options?: CookieOptions;
        }[]
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Cookies are refreshed by middleware when called from a Server Component.
        }
      }
    }
  });
}
