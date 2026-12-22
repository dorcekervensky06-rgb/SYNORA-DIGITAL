import { redirect } from "next/navigation";
import LoginForm from "./login-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAllowedOwner } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  let email: string | null | undefined;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    email = user?.email;
  } catch {
    email = null;
  }
  if (isAllowedOwner(email)) redirect("/admin-access");
  return <LoginForm errorCode={params.error} />;
}