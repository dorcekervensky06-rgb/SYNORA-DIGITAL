import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createServiceRoleClient,isAllowedOwner } from "@/lib/admin";
import RoleManager from "./role-manager";
export const dynamic="force-dynamic";
export const revalidate=0;
const modules=[["Bibliothèque numérique","Catalogue, notices et consultations"],["SYNORA AI","Utilisation et demandes IA"],["SYNORA Héritage","Ressources et archives culturelles"],["SYNORA Baccalauréat","Ressources et examens du bac"],["TCHALA UEH","Examens et ressources universitaires"],["Comptes et authentification","Inscription, connexion et profils"],["Feedback et réclamations","Retours et demandes utilisateurs"],["Annonces et notifications","Communications de la plateforme"]];
const branches=Array.from({length:14},(_,i)=>"Branche "+String(i+1).padStart(2,"0"));
function n(v:unknown){const x=Number(v);return Number.isFinite(x)?x.toLocaleString("fr-FR"):"—";}
function s(v:unknown){return v===null||v===undefined||v===""?"—":String(v);}
export default async function Dashboard(){
 const auth=await createSupabaseServerClient();const {data:{user}}=await auth.auth.getUser();
 if(!user||!isAllowedOwner(user.email))redirect("/?error=not_authorized");
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY)redirect("/?error=configuration");
 const db=createServiceRoleClient();
 const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(profileError||!profile||!["owner","admin"].includes(String(profile.role)))redirect("/?error=not_authorized");
 let overview:Record<string,unknown>|null=null;let users:Record<string,unknown>[]=[];let audit:Record<string,unknown>[]=[];let extendedCounts:Record<string,number|null>={};let dataError="";
 try{
  const [o,u,a,bac,tchala,heritage,academic,feedback,announcements,notifications]=await Promise.all([db.rpc("admin_dashboard_overview"),db.rpc("admin_user_directory"),db.from("admin_audit_logs").select("id,action,created_at,actor_user_id,target_user_id").order("created_at",{ascending:false}).limit(12),db.from("baccalaureat_exams").select("id",{count:"exact",head:true}),db.from("tchala_ueh_exams").select("id",{count:"exact",head:true}),db.from("eritaj_resources").select("id",{count:"exact",head:true}),db.from("eritaj_academic_works").select("id",{count:"exact",head:true}),db.from("user_feedback").select("id",{count:"exact",head:true}),db.from("announcements").select("id",{count:"exact",head:true}),db.from("user_notifications").select("id",{count:"exact",head:true})]);
  if(o.error)throw o.error;
  overview=Array.isArray(o.data)?(o.data[0] as Record<string,unknown>||null):null;
  if(u.error)dataError="Répertoire utilisateurs non accessible via l’API actuelle.";else users=(u.data||[]) as Record<string,unknown>[];
  if(!a.error)audit=(a.data||[]) as Record<string,unknown>[];
  extendedCounts={bac:bac.error?null:bac.count,tchala:tchala.error?null:tchala.count,heritage:heritage.error?null:heritage.count,academic:academic.error?null:academic.count,feedback:feedback.error?null:feedback.count,announcements:announcements.error?null:announcements.count,notifications:notifications.error?null:notifications.count};
 }catch(err){dataError=err instanceof Error?err.message:"Connexion aux données SYNORA indisponible.";}
 const metrics:Array<[string,unknown]>=[["Utilisateurs",overview?.total_users],["Ressources",overview?.total_books],["Ressources publiées",overview?.published_books],["En attente",overview?.pending_books],["Sessions actives",overview?.active_sessions],["Connexions aujourd’hui",overview?.logins_today],["Recherches aujourd’hui",overview?.searches_today],["Documents analysés",overview?.documents_analyzed],["Articles scientifiques",overview?.total_articles],["Examens BAC",extendedCounts.bac],["Examens TCHALA UEH",extendedCounts.tchala],["Ressources SYNORA Héritage",extendedCounts.heritage],["Travaux académiques",extendedCounts.academic],["Feedback reçus",extendedCounts.feedback],["Annonces",extendedCounts.announcements],["Notifications",extendedCounts.notifications]];
 return <main className="dashboard">
  <header className="dash-header"><a className="wordmark" href="/">SYNORA <b>PARAMETERS</b></a><div><span>{user.email}</span><form action="/auth/signout" method="post"><button className="ghost">Déconnexion</button></form></div></header>
  <section className="hero"><p className="eyebrow">CENTRE DE CONTRÔLE · ÉCOSYSTÈME DIGITAL</p><h1>Vue générale <em>SYNORA</em></h1><p>Supervision centralisée de SYNORA Digital 2027 et des 14 branches du réseau.</p><div className="source-line"><i/> Source : Supabase SYNORA Digital · lecture sécurisée</div></section>
  {dataError&&<div className="notice error"><strong>Connexion aux données à finaliser.</strong><br/>{dataError}<br/>Aucun chiffre simulé : les données restent indisponibles tant que la connexion serveur n’est pas configurée.</div>}
  <section className="section"><div className="section-head"><div><p className="eyebrow">INDICATEURS RÉELS</p><h2>Activité de la plateforme</h2></div><span className="tag">{overview?"Données API":"En attente de connexion"}</span></div><div className="metrics">{metrics.map(([label,value])=><article className="metric" key={String(label)}><small>{label}</small><strong>{overview?n(value):"—"}</strong></article>)}</div></section>
  <section className="section"><div className="section-head"><div><p className="eyebrow">COMPTES UTILISATEURS</p><h2>Répertoire des comptes</h2></div><span className="tag">{users.length} comptes renvoyés</span></div>
   {users.length===0?<p className="muted">Aucun compte disponible via la fonction admin_user_directory.</p>:<div className="table-wrap"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Inscription</th><th>Dernière activité</th><th>Gestion</th></tr></thead><tbody>{users.slice(0,50).map((u,i)=><tr key={s(u.user_id||i)}><td>{s(u.display_name)}</td><td>{s(u.email)}</td><td>{s(u.role)}</td><td>{s(u.joined_at)}</td><td>{s(u.last_seen_at)}</td><td><RoleManager userId={String(u.user_id)} role={String(u.role)} canManage={profile.role==="owner"}/></td></tr>)}</tbody></table></div>}
  </section>
  <section className="section"><div className="section-head"><div><p className="eyebrow">COUVERTURE FONCTIONNELLE</p><h2>Modules SYNORA Digital</h2></div><span className="tag">8 domaines suivis</span></div><div className="module-grid">{modules.map(([name,desc])=><article className="module" key={name}><span className="module-dot"/><h3>{name}</h3><p>{desc}</p><small>Suivi détaillé à relier aux événements du module</small></article>)}</div></section>
  <section className="section"><div className="section-head"><div><p className="eyebrow">SYNORA ECOSYSTEM</p><h2>Réseau des 14 branches</h2></div><span className="tag">Architecture centralisée</span></div><div className="branch-grid">{branches.map(name=><article className="branch" key={name}><strong>{name}</strong><span>À configurer</span><small>Site, base de données et administrateur local à associer</small></article>)}</div></section>
  <section className="section"><div className="section-head"><div><p className="eyebrow">SÉCURITÉ</p><h2>Journal administratif</h2></div><span className="tag">{audit.length} événements</span></div>{audit.length?audit.map((x,i)=><p className="audit-row" key={s(x.id||i)}><b>{s(x.action)}</b><small>{s(x.created_at)} · acteur {s(x.actor_user_id)}</small></p>):<p className="muted">Aucune entrée disponible ou journal non exposé.</p>}</section>
  <footer>© {new Date().getFullYear()} SYNORA · Parameters est une application séparée. Les changements de rôle sont réservés au propriétaire et journalisés. Les modules de paiement et les données de production restent hors périmètre.</footer>
 </main>;
}