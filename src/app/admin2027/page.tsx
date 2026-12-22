import { redirect } from "next/navigation";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";

export const dynamic = "force-dynamic";

export default async function Admin2027EntryPage() {
  const identity = await getAdminIdentity();
  if (!identity) redirect("/connexion?next=/admin2027");
  redirect("/admin");
}
