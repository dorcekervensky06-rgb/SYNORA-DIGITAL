import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const origin = request.nextUrl.origin;

  if (!code) {
    return NextResponse.redirect(new URL("/?error=auth_callback", origin));
  }

  let response = NextResponse.redirect(new URL("/admin-access", origin));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return NextResponse.redirect(new URL("/?error=configuration", origin));
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values: Array<{ name: string; value: string; options?: CookieOptions }>) {
        response = NextResponse.redirect(new URL("/dashboard", origin));
        values.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/?error=auth_exchange", origin));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const allowed = (process.env.PARAMETERS_OWNER_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase());

  if (!user?.email || !allowed.includes(user.email.toLowerCase())) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/?error=not_authorized", origin));
  }

  return response;
}
