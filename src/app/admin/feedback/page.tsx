import { redirect } from "next/navigation";
import Link from "next/link";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import AdminFeedback from "./AdminFeedback";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackPage() {
  const identity = await getAdminIdentity();
  if (!identity) redirect("/connexion?next=/admin/feedback");
  return <main className="shell section-shell admin-shell">
    <header className="topbar"><Link className="brand" href="/admin"><span>SYNORA <b>DIGITAL</b><small>GESTION DE LA COMMUNAUTÉ</small></span></Link><Link className="back-link" href="/admin">← Centre de contrôle</Link></header>
    <section className="admin-hero"><div><p className="eyebrow">ESPACE ADMINISTRATEUR</p><h1>Retours et<br/><em>réclamations.</em></h1><p className="intro">Consultez les suggestions, signalez les problèmes et répondez aux utilisateurs.</p></div></section>
    <AdminFeedback />
    <footer>© {new Date().getFullYear()} SYNORA DIGITAL · Gestion des retours</footer>
  </main>;
}
