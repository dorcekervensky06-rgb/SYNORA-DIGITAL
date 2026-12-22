import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Profile = { id: string; display_name: string | null; role: string; created_at: string; updated_at: string };
type EventRow = { id: number; user_id: string | null; session_id: string | null; module: string; event_type: string; metadata: Record<string, unknown>; created_at: string };
type SessionRow = { id: string; user_id: string; started_at: string; last_seen_at: string; ended_at: string | null; device_label: string | null };
type FeedbackRow = { id: string; user_id: string; feedback_type: string; subject: string; message: string; status: string; admin_response: string | null; created_at: string };
type AuditRow = { id: number; actor_user_id: string | null; target_user_id: string | null; action: string; metadata: Record<string, unknown>; created_at: string };

const panel: React.CSSProperties = { background: "linear-gradient(145deg,#102544,#0b1930)", border: "1px solid #284568", borderRadius: 18, padding: 20 };
const muted: React.CSSProperties = { color: "#9fb4d1", fontSize: 12 };
const th: React.CSSProperties = { textAlign: "left", color: "#a9bfdc", fontSize: 11, letterSpacing: ".08em", padding: "12px 10px", borderBottom: "1px solid #294566", whiteSpace: "nowrap" };
const td: React.CSSProperties = { padding: "12px 10px", borderBottom: "1px solid #1e3553", fontSize: 12, verticalAlign: "top" };

function date(value: string | null) {
  return value ? new Date(value).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—";
}
function shortId(value: string | null) { return value ? value.slice(0, 8) + "…" : "Anonyme"; }
function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes ? `${minutes} min ${rest} s` : `${rest} s`;
}

export default async function ParametersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/parameters");

  const { data: profile } = await supabase.from("profiles")
    .select("id,display_name,role,created_at,updated_at").eq("id", user.id).maybeSingle();
  if (!profile || !["admin", "owner"].includes(profile.role)) redirect("/");

  const [profilesRes, eventsRes, sessionsRes, feedbackRes, auditRes] = await Promise.all([
    supabase.from("profiles").select("id,display_name,role,created_at,updated_at").order("created_at", { ascending: false }).limit(500),
    supabase.from("activity_events").select("id,user_id,session_id,module,event_type,metadata,created_at").order("created_at", { ascending: false }).limit(250),
    supabase.from("user_sessions").select("id,user_id,started_at,last_seen_at,ended_at,device_label").order("started_at", { ascending: false }).limit(150),
    supabase.from("user_feedback").select("id,user_id,feedback_type,subject,message,status,admin_response,created_at").order("created_at", { ascending: false }).limit(150),
    supabase.from("admin_audit_logs").select("id,actor_user_id,target_user_id,action,metadata,created_at").order("created_at", { ascending: false }).limit(100)
  ]);

  const profiles = (profilesRes.data || []) as Profile[];
  const events = (eventsRes.data || []) as EventRow[];
  const sessions = (sessionsRes.data || []) as SessionRow[];
  const feedback = (feedbackRes.data || []) as FeedbackRow[];
  const audit = (auditRes.data || []) as AuditRow[];
  const names = new Map(profiles.map(p => [p.id, p.display_name || "Utilisateur sans nom"]));
  const admins = profiles.filter(p => ["admin", "owner"].includes(p.role));
  const activeSeconds = events.filter(e => e.event_type === "active_time")
    .reduce((sum, e) => sum + Number(e.metadata?.duration_seconds || 0), 0);
  const pageViews = events.filter(e => e.event_type === "page_view").length;
  const clicks = events.filter(e => e.event_type === "click").length;
  const reads = events.filter(e => e.event_type === "reading_start").length;
  const openSessions = sessions.filter(s => !s.ended_at).length;
  const pendingFeedback = feedback.filter(f => !["resolved", "closed"].includes(f.status)).length;
  const errorMessages = [profilesRes.error, eventsRes.error, sessionsRes.error, feedbackRes.error, auditRes.error].filter(Boolean);

  return (
    <main style={{ minHeight: "100vh", background: "radial-gradient(ellipse at 50% -15%,#173d68 0,#071329 58%)", color: "#f2f6ff", padding: "22px clamp(14px,3vw,38px) 60px", fontFamily: "Inter,Arial,sans-serif" }}>
      <div style={{ maxWidth: 1450, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", paddingBottom: 20, borderBottom: "1px solid #294568" }}>
          <div>
            <p style={{ color: "#e5bd63", letterSpacing: ".22em", fontSize: 10, fontWeight: 800, margin: "0 0 8px" }}>SYNORA DIGITAL · CONTRÔLE INTERNE</p>
            <h1 style={{ fontSize: "clamp(28px,4vw,42px)", margin: 0, letterSpacing: "-.04em" }}>SYNORA <span style={{ color: "#e5bd63" }}>PARAMETERS</span></h1>
            <p style={{ ...muted, marginBottom: 0 }}>Centre d’administration · Connecté à Supabase</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ border: "1px solid #c59d43", color: "#f3d78e", background: "#4a3918", borderRadius: 30, padding: "8px 13px", fontSize: 11, fontWeight: 800 }}>STAGING · BASE DE TEST</span>
            <Link href="/" style={{ color: "#d8e7fb", border: "1px solid #35577d", padding: "9px 13px", borderRadius: 9, fontSize: 12 }}>← Retour au site</Link>
          </div>
        </header>

        <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", padding: "18px 0" }}>
          {[["#overview","Vue d’ensemble"],["#users","Utilisateurs"],["#activity","Activité"],["#feedback","Feedback"],["#sessions","Sessions"],["#admins","Administrateurs"],["#audit","Journal d’administration"]].map(([href,label]) => <a key={href} href={href} style={{ border: "1px solid #294568", background: "#102544", borderRadius: 30, padding: "8px 12px", color: "#dce8fa", fontSize: 11 }}>{label}</a>)}
        </nav>

        {errorMessages.length > 0 && <div role="alert" style={{ ...panel, borderColor: "#a85b5b", color: "#ffc2c2", marginBottom: 16 }}>Certaines données n’ont pas pu être chargées. Vérifiez les autorisations RLS de Supabase avant d’élargir les accès.</div>}

        <section id="overview">
          <div style={{ marginBottom: 14 }}><p style={{ ...muted, color: "#e5bd63", letterSpacing: ".16em", fontWeight: 800 }}>INDICATEURS ENREGISTRÉS</p><h2 style={{ margin: "4px 0 16px", fontSize: 21 }}>Vue d’ensemble</h2></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(165px,1fr))", gap: 12 }}>
            {[
              ["Utilisateurs", profiles.length, "Profils enregistrés"],
              ["Administrateurs", admins.length, "Rôles admin et owner"],
              ["Pages consultées", pageViews, "Dans les 250 derniers événements"],
              ["Clics", clicks, "Dans les 250 derniers événements"],
              ["Lectures lancées", reads, "Dans les 250 derniers événements"],
              ["Temps actif", duration(activeSeconds), "Durée visible cumulée"],
              ["Sessions ouvertes", openSessions, "Sans date de fin"],
              ["Feedback à traiter", pendingFeedback, "Retours non clôturés"]
            ].map(([label,value,sub]) => <article key={String(label)} style={{ ...panel, minHeight: 112 }}><p style={{ ...muted, margin: 0 }}>{label}</p><strong style={{ display: "block", fontSize: 26, margin: "12px 0 5px", color: "#f2d58d" }}>{value}</strong><span style={muted}>{sub}</span></article>)}
          </div>
          <p style={{ ...muted, marginTop: 12 }}>Les compteurs d’activité commenceront à augmenter lorsque le suivi sera activé sur le site. Les anciens clics et lectures ne peuvent pas être reconstitués rétroactivement.</p>
        </section>

        <section id="users" style={{ ...panel, marginTop: 24, overflowX: "auto" }}>
          <h2 style={{ marginTop: 0 }}>Tous les utilisateurs <span style={muted}>({profiles.length})</span></h2>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}><thead><tr>{["Nom affiché","Rôle","Identifiant","Inscription","Mise à jour"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
            {profiles.map(p=><tr key={p.id}><td style={td}><b>{p.display_name || "Sans nom"}</b></td><td style={td}>{p.role}</td><td style={td}><code>{shortId(p.id)}</code></td><td style={td}>{date(p.created_at)}</td><td style={td}>{date(p.updated_at)}</td></tr>)}
            {!profiles.length && <tr><td style={td} colSpan={5}>Aucun profil accessible.</td></tr>}
          </tbody></table>
          <p style={muted}>Les adresses e-mail et les identifiants de connexion restent dans Supabase Auth ; ils ne sont pas exposés par la table publique des profils.</p>
        </section>

        <section id="activity" style={{ ...panel, marginTop: 18, overflowX: "auto" }}>
          <h2 style={{ marginTop: 0 }}>Activité détaillée <span style={muted}>({events.length} derniers événements)</span></h2>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}><thead><tr>{["Utilisateur","Événement","Espace","Page / élément","Durée","Date"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
            {events.map(e=><tr key={e.id}><td style={td}>{names.get(e.user_id || "") || shortId(e.user_id)}</td><td style={td}>{e.event_type}</td><td style={td}>{e.module}</td><td style={td}>{String(e.metadata?.page_path || e.metadata?.element_label || "—")}</td><td style={td}>{e.event_type === "active_time" ? duration(Number(e.metadata?.duration_seconds || 0)) : "—"}</td><td style={td}>{date(e.created_at)}</td></tr>)}
            {!events.length && <tr><td style={td} colSpan={6}>Aucun événement enregistré pour le moment.</td></tr>}
          </tbody></table>
        </section>

        <section id="feedback" style={{ ...panel, marginTop: 18, overflowX: "auto" }}>
          <h2 style={{ marginTop: 0 }}>Feedback et réclamations <span style={muted}>({feedback.length})</span></h2>
          {feedback.map(f=><article key={f.id} style={{ borderTop: "1px solid #294568", padding: "14px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><b>{f.subject}</b><span style={{ color: "#e5bd63", fontSize: 12 }}>{f.status} · {f.feedback_type}</span></div>
            <p style={{ color: "#d2def0", fontSize: 13, lineHeight: 1.6 }}>{f.message}</p>
            <p style={muted}>Par {names.get(f.user_id) || shortId(f.user_id)} · {date(f.created_at)}</p>
            {f.admin_response && <p style={{ color: "#b9d7ff", fontSize: 12 }}>Réponse : {f.admin_response}</p>}
          </article>)}
          {!feedback.length && <p style={muted}>Aucun retour enregistré.</p>}
        </section>

        <section id="sessions" style={{ ...panel, marginTop: 18, overflowX: "auto" }}>
          <h2 style={{ marginTop: 0 }}>Sessions et temps passé <span style={muted}>({sessions.length})</span></h2>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}><thead><tr>{["Utilisateur","Appareil","Début","Dernière activité","Fin","Durée observée"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
            {sessions.map(s=>{const end=s.ended_at || s.last_seen_at; const seconds=Math.max(0,Math.floor((new Date(end).getTime()-new Date(s.started_at).getTime())/1000));return <tr key={s.id}><td style={td}>{names.get(s.user_id) || shortId(s.user_id)}</td><td style={td}>{s.device_label || "—"}</td><td style={td}>{date(s.started_at)}</td><td style={td}>{date(s.last_seen_at)}</td><td style={td}>{date(s.ended_at)}</td><td style={td}>{duration(seconds)}</td></tr>})}
            {!sessions.length && <tr><td style={td} colSpan={6}>Aucune session enregistrée.</td></tr>}
          </tbody></table>
          <p style={muted}>La durée de session est une estimation entre le début et la dernière activité. Le temps actif est calculé séparément à partir des événements de visibilité.</p>
        </section>

        <section id="admins" style={{ ...panel, marginTop: 18 }}>
          <h2 style={{ marginTop: 0 }}>Administrateurs autorisés</h2>
          {admins.map(a=><div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 0", borderTop: "1px solid #294568", flexWrap: "wrap" }}><div><b>{a.display_name || "Administrateur sans nom"}</b><p style={muted}>{a.role} · {shortId(a.id)}</p></div><span style={{ color: "#e5bd63", fontSize: 12 }}>Accès reconnu</span></div>)}
          {!admins.length && <p style={muted}>Aucun administrateur dans les profils.</p>}
        </section>

        <section id="audit" style={{ ...panel, marginTop: 18, overflowX: "auto" }}>
          <h2 style={{ marginTop: 0 }}>Journal des actions administratives</h2>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 650 }}><thead><tr>{["Administrateur","Action","Utilisateur concerné","Date","Détails"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
            {audit.map(a=><tr key={a.id}><td style={td}>{names.get(a.actor_user_id || "") || shortId(a.actor_user_id)}</td><td style={td}>{a.action}</td><td style={td}>{names.get(a.target_user_id || "") || shortId(a.target_user_id)}</td><td style={td}>{date(a.created_at)}</td><td style={td}><code>{JSON.stringify(a.metadata || {})}</code></td></tr>)}
            {!audit.length && <tr><td style={td} colSpan={5}>Aucune action administrative enregistrée.</td></tr>}
          </tbody></table>
        </section>

        <footer style={{ borderTop: "1px solid #294568", marginTop: 28, paddingTop: 18, ...muted }}>SYNORA PARAMETERS · Accès restreint aux rôles admin et owner · Les données affichées proviennent de Supabase Staging.</footer>
      </div>
    </main>
  );
}
