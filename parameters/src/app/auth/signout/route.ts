import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { clearAdminSecondFactor } from "@/lib/admin-second-factor";

export async function POST(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/", request.url));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values: Array<{ name: string; value: string; options?: CookieOptions }>) {
          values.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    });
    await supabase.auth.signOut();
  }

  clearAdminSecondFactor(response);
  return response;
}