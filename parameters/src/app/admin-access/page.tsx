import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAllowedOwner } from "@/lib/admin";
import { hasAdminSecondFactor } from "@/lib/admin-second-factor";
import AdminAccessForm from "./admin-access-form";

export const dynamic = "force-dynamic";

export default async function AdminAccessPage() {
  const auth = await createSupabaseServerClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user || !isAllowedOwner(user.email)) redirect("/admin-login?error=not_authorized");
  if (await hasAdminSecondFactor(user.id)) redirect("/dashboard");
  return <AdminAccessForm email={user.email || ""} />;
}
