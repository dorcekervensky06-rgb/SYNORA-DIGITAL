import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import { createServiceRoleClient } from "@/lib/admin";
import RoleManager from "./role-manager";
import AdminWorkspace from "./admin-workspace";
import DomainWorkspace from "./domain-workspace";
import SystemHealth from "./system-health";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function n(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString("fr-FR") : "—";
}
function s(value: unknown) { return value === null || value === undefined || value === "" ? "—" : String(value); }
function userLabel(id: unknown, users: Record<string, unknown>[]) {
  const found = users.find(entry => String(entry.user_id) === String(id));
  return found ? s(found.display_name) : s(id);
}

export default async function Dashboard() {
  const user = await getAdminSession();
  if (!user) redirect("/admin-login?error=not_authorized");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) redirect("/admin-login?error=configuration");
  const db = createServiceRoleClient();
  const { data: profile, error: profileError } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profileError || !profile || !["owner", "admin"].includes(String(profile.role))) redirect("/?error=not_authorized");

  const [
    overviewResult, usersResult, auditResult, booksResult, bacResult, tchalaResult,
    heritageResult, academicResult, legalResult, prepResult, feedbackResult,
    announcementResult, notificationResult, campaignResult, activityResult,
    documentsResult, conversationsResult, workspaceResult, sessionsResult, visitsResult
  ] = await Promise.all([
    db.rpc("admin_dashboard_overview"),
    db.rpc("admin_user_directory"),
    db.from("admin_audit_logs").select("id,action,created_at,actor_user_id,target_user_id").order("created_at", { ascending: false }).limit(20),
    db.from("books").select("id", { count: "exact", head: true }),
    db.from("baccalaureat_exams").select("id", { count: "exact", head: true }),
    db.from("tchala_ueh_exams").select("id", { count: "exact", head: true }),
    db.from("eritaj_resources").select("id", { count: "exact", head: true }),
    db.from("eritaj_academic_works").select("id", { count: "exact", head: true }),
    db.from("eritaj_legal_texts").select("id", { count: "exact", head: true }),
    db.from("tchala_preparation_resources").select("id", { count: "exact", head: true }),
    db.from("user_feedback").select("id", { count: "exact", head: true }),
    db.from("announcements").select("id", { count: "exact", head: true }),
    db.from("user_notifications").select("id", { count: "exact", head: true }),
    db.from("donation_campaigns").select("id", { count: "exact", head: true }),
    db.from("activity_events").select("id", { count: "exact", head: true }),
    db.from("documents").select("id", { count: "exact", head: true }),
    db.from("conversations").select("id", { count: "exact", head: true }),
    db.from("admin_workspace_records").select("id,area,title,description,status,created_at,updated_at").order("updated_at", { ascending: false }).limit(250),
    db.from("user_sessions").select("id", { count: "exact", head: true }),
    db.rpc("parameters_visit_stats")
  ]);

  const overview = overviewResult.error ? null : (Array.isArray(overviewResult.data) ? overviewResult.data[0] : null) as Record<string, unknown> | null;
  const users = usersResult.error ? [] : (usersResult.data || []) as Record<string, unknown>[];
  const audit = auditResult.error ? [] : (auditResult.data || []) as Record<string, unknown>[];
  const visitStats = visitsResult.error ? null : (Array.isArray(visitsResult.data) ? visitsResult.data[0] : visitsResult.data) as Record<string, unknown> | null;
  const feedbackItems = await db.from("user_feedback").select("id,feedback_type,subject,message,status,admin_response,created_at").order("created_at", { ascending: false }).limit(40);
  const announcementItems = await db.from("announcements").select("id,title,status,created_at").order("created_at", { ascending: false }).limit(40);
  const notificationItems = await db.from("user_notifications").select("id,user_id,title,body,notification_type,created_at").order("created_at", { ascending: false }).limit(50);
  const campaignItems = await db.from("donation_campaigns").select("id,title,description,goal_amount,currency,status,created_at").order("created_at", { ascending: false }).limit(40);
  const records = workspaceResult.error ? [] : (workspaceResult.data || []) as { id: string; area: "projects" | "human_resources" | "crm" | "marketing" | "ai_operations" | "infrastructure" | "document_center"; title: string; description: string; status: string; created_at: string; updated_at: string }[];

  const count = (result: { count: number | null; error: unknown }) => result.error ? null : result.count;
  const metricItems: [string, unknown][] = [
    ["Comptes utilisateurs", overview?.total_users],
    ["Livres et notices", count(booksResult)],
    ["Ressources publiées", overview?.published_books],
    ["Ressources en attente", overview?.pending_books],
    ["Sessions enregistrées", count(sessionsResult)],
    ["Visites enregistrées", visitStats?.total_visits],
    ["Visiteurs uniques", visitStats?.unique_visitors],
    ["Connexions aujourd’hui", overview?.logins_today],
    ["Recherches aujourd’hui", overview?.searches_today],
    ["Documents analysés", overview?.documents_analyzed],
    ["Conversations SYNORA AI", count(conversationsResult)],
    ["Examens BAC", count(bacResult)],
    ["Examens TCHALA UEH", count(tchalaResult)],
    ["Ressources SYNORA Héritage", count(heritageResult)],
    ["Travaux académiques", count(academicResult)],
    ["Textes juridiques", count(legalResult)],
    ["Ressources de préparation", count(prepResult)],
    ["Feedback reçus", count(feedbackResult)],
    ["Annonces", count(announcementResult)],
    ["Notifications", count(notificationResult)],
    ["Campagnes de dons", count(campaignResult)],
    ["Événements d’activité", count(activityResult)],
    ["Documents utilisateurs", count(documentsResult)]
  ];

  const modules = [
    { title: "Bibliothèque numérique", detail: "Catalogue, notices et consultations", value: count(booksResult), state: booksResult.error ? "Indisponible" : "Connecté" },
    { title: "SYNORA AI", detail: "Conversations et documents de travail", value: count(conversationsResult), state: conversationsResult.error ? "Indisponible" : "Données connectées" },
    { title: "SYNORA Héritage", detail: "Ressources, travaux académiques et textes juridiques", value: [count(heritageResult), count(academicResult), count(legalResult)].every(v => v !== null) ? (Number(count(heritageResult)) + Number(count(academicResult)) + Number(count(legalResult))) : null, state: [heritageResult, academicResult, legalResult].some(r => r.error) ? "Partiel" : "Connecté" },
    { title: "SYNORA Baccalauréat", detail: "Catalogue des examens du baccalauréat", value: count(bacResult), state: bacResult.error ? "Indisponible" : "Connecté" },
    { title: "TCHALA UEH", detail: "Examens et ressources de préparation", value: [count(tchalaResult), count(prepResult)].every(v => v !== null) ? Number(count(tchalaResult)) + Number(count(prepResult)) : null, state: tchalaResult.error || prepResult.error ? "Partiel" : "Connecté" },
    { title: "Comptes et authentification", detail: "Profils, sessions et répertoire utilisateurs", value: usersResult.error ? null : users.length, state: usersResult.error ? "Indisponible" : "Connecté" },
    { title: "Feedback et réclamations", detail: "Retours utilisateurs et réponses administratives", value: count(feedbackResult), state: feedbackResult.error ? "Indisponible" : "Connecté" },
    { title: "Annonces et notifications", detail: "Diffusion d’annonces et notifications en base", value: count(notificationResult), state: announcementResult.error || notificationResult.error ? "Partiel" : "Connecté" }
  ];

  const management = [
    { title: "Centre de contrôle", detail: "Vue générale et indicateurs", state: overviewResult.error ? "Indisponible" : "Connecté" },
    { title: "Analytique et suivi des utilisateurs", detail: "Statistiques, événements et sessions", state: overviewResult.error || activityResult.error ? "Partiel" : "Connecté" },
    { title: "Centre de sécurité", detail: "Rôles, journal administratif et contrôles d’accès", state: auditResult.error || usersResult.error ? "Partiel" : "Connecté" },
    { title: "Gestion de projets", detail: "Registre des projets et suivi", state: workspaceResult.error ? "Indisponible" : "Registre connecté" },
    { title: "Gestion financière et commerciale", detail: "Campagnes et objectifs de dons; paiements désactivés", state: campaignResult.error ? "Indisponible" : "Connecté" },
    { title: "Support et communication", detail: "Réclamations et annonces", state: feedbackResult.error || announcementResult.error ? "Partiel" : "Connecté" },
    { title: "Infrastructure et bases de données", detail: "Accès aux tables et registre des interventions", state: workspaceResult.error ? "Partiel" : "Registre connecté" },
    { title: "Ressources humaines", detail: "Registre administratif des équipes", state: workspaceResult.error ? "Indisponible" : "Registre connecté" },
    { title: "Relation utilisateurs (CRM)", detail: "Registre des dossiers et demandes utilisateurs", state: workspaceResult.error ? "Indisponible" : "Registre connecté" },
    { title: "Marketing", detail: "Registre des actions et campagnes de communication", state: workspaceResult.error ? "Indisponible" : "Registre connecté" },
    { title: "Gestion de l’intelligence artificielle", detail: "Registre des tâches et contrôles IA", state: workspaceResult.error || conversationsResult.error ? "Partiel" : "Registre connecté" },
    { title: "Centre documentaire", detail: "Documents utilisateurs et registre administratif", state: documentsResult.error || workspaceResult.error ? "Partiel" : "Connecté" },
    { title: "Rapports et exportations", detail: "Export CSV des indicateurs", state: "Export disponible" },
    { title: "Centre de notifications", detail: "Annonces et notifications en base", state: announcementResult.error || notificationResult.error ? "Partiel" : "Connecté" }
  ];

  return <main className="dashboard">
    <header className="dash-header"><a className="wordmark" href="/">SYNORA <b>PARAMETERS</b></a><div><span>{user.email}</span><form action="/auth/signout" method="post"><button className="ghost">Déconnexion</button></form></div></header>
    <section className="hero"><p className="eyebrow">CENTRE DE CONTRÔLE · ÉCOSYSTÈME DIGITAL</p><h1>Vue générale <em>SYNORA</em></h1><p>Supervision administrative des modules SYNORA Digital et des 14 domaines de gestion.</p><div className="source-line"><i/> Source : Supabase Staging · données réelles · aucun chiffre simulé</div>
      <nav className="dashboard-nav"><a href="#indicators">Indicateurs</a><a href="#accounts">Comptes</a><a href="#modules">Modules</a><a href="#management">Domaines</a><a href="#system-health">Diagnostic</a><a href="#domain-workspace">Registres</a><a href="#admin-workspace">Feedback</a><a href="#notifications">Notifications</a><a href="#audit">Sécurité</a></nav>
    </section>
    <section className="section" id="indicators"><div className="section-head"><div><p className="eyebrow">INDICATEURS RÉELS</p><h2>Activité de la plateforme</h2></div><span className="tag">{overview ? "Données API connectées" : "Statistiques partiellement indisponibles"}</span></div><div className="metrics">{metricItems.map(([label, value]) => <article className="metric" key={label}><small>{label}</small><strong>{n(value)}</strong></article>)}</div></section>
    <section className="section" id="accounts"><div className="section-head"><div><p className="eyebrow">COMPTES UTILISATEURS</p><h2>Répertoire des comptes</h2></div><span className="tag">{users.length} compte(s) affiché(s) · limite 250</span></div>
      {users.length === 0 ? <p className="muted">Aucun compte disponible via le répertoire administrateur.{usersResult.error ? " Vérifiez la fonction SQL admin_user_directory." : ""}</p> : <div className="table-wrap"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Inscription</th><th>Dernière activité</th><th>Gestion</th></tr></thead><tbody>{users.slice(0, 250).map((entry, index) => <tr key={s(entry.user_id || index)}><td>{s(entry.display_name)}</td><td>{s(entry.email)}</td><td>{s(entry.role)}</td><td>{s(entry.joined_at)}</td><td>{s(entry.last_seen_at)}</td><td><RoleManager userId={String(entry.user_id)} role={String(entry.role)} canManage={profile.role === "owner"}/></td></tr>)}</tbody></table></div>}
    </section>
    <section className="section" id="modules"><div className="section-head"><div><p className="eyebrow">COUVERTURE FONCTIONNELLE</p><h2>Modules SYNORA Digital</h2></div><span className="tag">8 modules vérifiés par requêtes</span></div><div className="module-grid">{modules.map(item => <article className="module" key={item.title}><span className="module-dot"/><h3>{item.title}</h3><p>{item.detail}</p><strong className="module-count">{n(item.value)} élément(s)</strong><small>{item.state}</small></article>)}</div></section>
    <section className="section" id="management"><div className="section-head"><div><p className="eyebrow">ADMINISTRATION CENTRALE</p><h2>14 domaines de gestion</h2></div><span className="tag">État issu des connexions serveur</span></div><div className="branch-grid">{management.map(item => <article className="branch" key={item.title}><strong>{item.title}</strong><span>{item.state}</span><small>{item.detail}</small></article>)}</div></section>
    <SystemHealth/>
    <DomainWorkspace initialRecords={records}/>
    <AdminWorkspace feedback={(feedbackItems.data || []) as never} announcements={(announcementItems.data || []) as never} notifications={(notificationItems.data || []).map(item => ({ ...item, recipient: userLabel(item.user_id, users) })) as never} campaigns={(campaignItems.data || []) as never}/>
    <section className="section"><div className="section-head"><div><p className="eyebrow">RAPPORTS ET EXPORTATIONS</p><h2>Rapport de données</h2></div><a className="ghost" href="/api/admin/export">Télécharger le rapport CSV</a></div><p className="muted">Le rapport présente les totaux des tables principales de Supabase Staging. Les valeurs indisponibles sont signalées dans le fichier.</p></section>
    <section className="section" id="audit"><div className="section-head"><div><p className="eyebrow">SÉCURITÉ ET TRAÇABILITÉ</p><h2>Journal administratif</h2></div><span className="tag">{audit.length} événement(s) récent(s)</span></div>{audit.length ? audit.map((entry, index) => <p className="audit-row" key={s(entry.id || index)}><b>{s(entry.action)}</b><small>{s(entry.created_at)} · acteur {userLabel(entry.actor_user_id, users)}</small></p>) : <p className="muted">Aucun événement disponible ou journal non exposé.</p>}</section>
    <footer>© {new Date().getFullYear()} SYNORA · Parameters est une application administrative séparée. Les données affichées proviennent de Supabase Staging. Aucun paiement ni accès à la base Production n’est activé ici.</footer>
  </main>;
}
