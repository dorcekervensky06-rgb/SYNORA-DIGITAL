import { createClient } from "@/lib/supabase/server";

export type SynoraAdminRole = "owner" | "admin";

export async function getAdminIdentity() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !["owner", "admin"].includes(profile.role)) return null;

  return {
    user,
    role: profile.role as SynoraAdminRole,
    displayName: profile.display_name || user.email?.split("@")[0] || "Administrateur"
  };
}
