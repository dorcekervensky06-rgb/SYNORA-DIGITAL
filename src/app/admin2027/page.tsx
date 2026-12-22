import { redirect } from "next/navigation";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import AdminDashboard from "@/app/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function Admin2027Page() {
  const identity = await getAdminIdentity();
  if (!identity) redirect("/connexion?next=/admin2027");
  return <AdminDashboard />;
}
