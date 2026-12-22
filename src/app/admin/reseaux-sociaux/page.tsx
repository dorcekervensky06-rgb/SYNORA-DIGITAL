import { redirect } from "next/navigation";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import AdminSocialLinks from "./AdminSocialLinks";

export const dynamic = "force-dynamic";

export default async function SocialLinksAdminPage() {
  const identity = await getAdminIdentity();
  if (!identity) redirect("/connexion?next=/admin/reseaux-sociaux");
  return <AdminSocialLinks />;
}
