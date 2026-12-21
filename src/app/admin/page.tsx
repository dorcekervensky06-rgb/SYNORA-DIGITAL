import { redirect } from "next/navigation";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import AdminDashboard from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const identity = await getAdminIdentity();
  if (!identity) redirect("/connexion?next=/admin");
  return <AdminDashboard />;
}
