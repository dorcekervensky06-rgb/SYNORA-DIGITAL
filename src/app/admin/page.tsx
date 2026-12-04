import { redirect } from "next/navigation";
import { hasAdminGateAccess } from "@/lib/admin-gate";
import AdminDashboard from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await hasAdminGateAccess())) redirect("/admin-509");
  return <AdminDashboard />;
}
