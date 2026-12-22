import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-session";
import { createServiceRoleClient, isAllowedOwner } from "@/lib/admin";

const feedbackStatuses = ["received", "in_progress", "resolved", "closed"] as const;
const campaignStatuses = ["draft", "published", "closed"] as const;
const workspaceAreas = ["projects", "human_resources", "crm", "marketing", "ai_operations", "infrastructure", "document_center"] as const;
const workspaceStatuses = ["active", "planned", "paused", "completed", "archived"] as const;

export async function POST(request: Request) {
 const user = await getAdminSession();
 if (!user || !isAllowedOwner(user.email)) return NextResponse.json({ error: "Accès non autorisé." }, { status: 401 });
 if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 503 });
 const db = createServiceRoleClient();
 const { data: actor, error: actorError } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
 if (actorError || !actor || !["owner", "admin"].includes(actor.role)) return NextResponse.json({ error: "Droits administrateur requis." }, { status: 403 });
 const body = await request.json().catch(() => null) as Record<string, unknown> | null;
 if (!body || typeof body.action !== "string") return NextResponse.json({ error: "Demande invalide." }, { status: 400 });

 if (body.action === "feedback_update") {
  const id = typeof body.id === "string" ? body.id : "", status = body.status;
  const response = typeof body.adminResponse === "string" ? body.adminResponse.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !feedbackStatuses.includes(status as typeof feedbackStatuses[number]) || response.length > 5000) return NextResponse.json({ error: "Informations de suivi invalides." }, { status: 400 });
  const { data: previous, error: readError } = await db.from("user_feedback").select("user_id,status,subject,admin_response").eq("id", id).maybeSingle();
  if (readError || !previous) return NextResponse.json({ error: "Retour introuvable." }, { status: 404 });
  const { error } = await db.from("user_feedback").update({ status, admin_response: response || null, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return NextResponse.json({ error: "Mise à jour impossible." }, { status: 409 });

  let notification: { id: string; user_id: string; title: string; body: string; notification_type: string; created_at: string } | null = null;
  let notificationWarning: string | null = null;
  const hasNewResponse = Boolean(response) && response !== String(previous.admin_response || "");
  if (hasNewResponse) {
   const bodyText = `Une réponse a été ajoutée à votre retour « ${previous.subject} » : ${response}`.slice(0, 2000);
   const { data: createdNotification, error: notificationError } = await db.from("user_notifications")
    .insert({ user_id: previous.user_id, title: "Réponse à votre feedback", body: bodyText, notification_type: "feedback" })
    .select("id,user_id,title,body,notification_type,created_at").single();
   if (notificationError) notificationWarning = "La réponse est enregistrée, mais la notification n’a pas pu être créée.";
   else notification = createdNotification;
  }

  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, target_user_id: previous.user_id, action: "feedback_status_updated", metadata: { feedback_id: id, subject: previous.subject, previous_status: previous.status, new_status: status, notification_sent: Boolean(notification) } });
  return NextResponse.json({ success: true, notificationSent: hasNewResponse ? Boolean(notification) : null, notificationWarning, notification });
 }

 if (body.action === "announcement_create") {
  const title = typeof body.title === "string" ? body.title.trim() : "", content = typeof body.content === "string" ? body.content.trim() : "";
  if (title.length < 3 || title.length > 180 || content.length < 10 || content.length > 12000) return NextResponse.json({ error: "Le titre (3–180 caractères) et le contenu (10–12 000 caractères) sont requis." }, { status: 400 });
  const { data, error } = await db.from("announcements").insert({ title, body: content, status: "draft", created_by: user.id }).select("id,title,status,created_at").single();
  if (error) return NextResponse.json({ error: "Création du brouillon impossible." }, { status: 409 });
  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, target_user_id: user.id, action: "announcement_created", metadata: { announcement_id: data.id, title } });
  return NextResponse.json({ success: true, announcement: data });
 }

 if (body.action === "announcement_publish") {
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const { data: announcement, error: readError } = await db.from("announcements").select("id,title,body,status").eq("id", id).maybeSingle();
  if (readError || !announcement) return NextResponse.json({ error: "Annonce introuvable." }, { status: 404 });
  if (announcement.status !== "published") {
   const { error: publishError } = await db.from("announcements").update({ status: "published", published_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id);
   if (publishError) return NextResponse.json({ error: "Publication impossible." }, { status: 409 });
  }
  const { data: existingRows, error: existingError } = await db.from("user_notifications").select("user_id").eq("announcement_id", id);
  if (existingError) return NextResponse.json({ error: "Impossible de vérifier les notifications déjà créées." }, { status: 409 });
  const alreadyNotified = new Set((existingRows || []).map(row => row.user_id));
  let page = 1, notified = 0;
  while (true) {
   const { data: result, error } = await db.auth.admin.listUsers({ page, perPage: 500 });
   if (error) return NextResponse.json({ error: "Annonce publiée, mais la diffusion des notifications doit être vérifiée." }, { status: 207 });
   const recipients = result.users.filter(recipient => !alreadyNotified.has(recipient.id));
   if (recipients.length) {
    const rows = recipients.map(recipient => ({ user_id: recipient.id, announcement_id: id, title: announcement.title, body: announcement.body.slice(0, 2000), notification_type: "announcement" }));
    const { error: insertError } = await db.from("user_notifications").insert(rows);
    if (insertError) return NextResponse.json({ error: "Annonce publiée, mais une partie des notifications doit être vérifiée.", notified }, { status: 207 });
    notified += rows.length;
   }
   if (result.users.length < 500) break;
   page += 1;
  }
  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, target_user_id: user.id, action: "announcement_published", metadata: { announcement_id: id, title: announcement.title, notifications_created: notified } });
  return NextResponse.json({ success: true, notified });
 }

 if (body.action === "campaign_create") {
  const title = typeof body.title === "string" ? body.title.trim() : "", description = typeof body.description === "string" ? body.description.trim() : "";
  const currency = body.currency === "HTG" ? "HTG" : body.currency === "USD" ? "USD" : "";
  const goalAmount = body.goalAmount === "" || body.goalAmount === null || body.goalAmount === undefined ? null : Number(body.goalAmount);
  if (title.length < 3 || title.length > 180 || description.length < 5 || description.length > 10000 || !currency || (goalAmount !== null && (!Number.isFinite(goalAmount) || goalAmount < 0))) return NextResponse.json({ error: "Vérifiez le titre, la description, la devise et l’objectif." }, { status: 400 });
  const { data, error } = await db.from("donation_campaigns").insert({ title, description, currency, goal_amount: goalAmount, status: "draft", created_by: user.id }).select("id,title,description,goal_amount,currency,status,created_at").single();
  if (error) return NextResponse.json({ error: "Création de la campagne impossible." }, { status: 409 });
  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, target_user_id: user.id, action: "donation_campaign_created", metadata: { campaign_id: data.id, title, currency } });
  return NextResponse.json({ success: true, campaign: data });
 }

 if (body.action === "campaign_status") {
  const id = typeof body.id === "string" ? body.id : "", status = body.status;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !campaignStatuses.includes(status as typeof campaignStatuses[number])) return NextResponse.json({ error: "Informations de campagne invalides." }, { status: 400 });
  const { data: previous, error: readError } = await db.from("donation_campaigns").select("status,title").eq("id", id).maybeSingle();
  if (readError || !previous) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  const { error } = await db.from("donation_campaigns").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return NextResponse.json({ error: "Mise à jour de la campagne impossible." }, { status: 409 });
  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, target_user_id: user.id, action: "donation_campaign_status_updated", metadata: { campaign_id: id, title: previous.title, previous_status: previous.status, new_status: status } });
  return NextResponse.json({ success: true });
 }

 if (body.action === "workspace_create") {
  const area = body.area, title = typeof body.title === "string" ? body.title.trim() : "", description = typeof body.description === "string" ? body.description.trim() : "";
  if (!workspaceAreas.includes(area as typeof workspaceAreas[number]) || title.length < 3 || title.length > 180 || description.length > 10000) return NextResponse.json({ error: "Espace, titre ou description invalide." }, { status: 400 });
  const { data, error } = await db.from("admin_workspace_records").insert({ area, title, description, status: "active", created_by: user.id }).select("id,area,title,description,status,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: "Création impossible. Vérifiez la migration du registre administratif." }, { status: 409 });
  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, target_user_id: user.id, action: "workspace_record_created", metadata: { record_id: data.id, area, title } });
  return NextResponse.json({ success: true, record: data });
 }

 if (body.action === "workspace_update") {
  const id = typeof body.id === "string" ? body.id : "", status = body.status;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !workspaceStatuses.includes(status as typeof workspaceStatuses[number]) || status === "archived") return NextResponse.json({ error: "Identifiant ou statut invalide." }, { status: 400 });
  const { data, error } = await db.from("admin_workspace_records").update({ status, updated_at: new Date().toISOString() }).eq("id", id).select("id,area,title,description,status,created_at,updated_at").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Élément introuvable ou mise à jour impossible." }, { status: 409 });
  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, action: "workspace_record_status_updated", metadata: { record_id: id, status } });
  return NextResponse.json({ success: true, record: data });
 }

 if (body.action === "workspace_archive") {
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const { data, error } = await db.from("admin_workspace_records").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).select("id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Élément introuvable ou archivage impossible." }, { status: 409 });
  await db.from("admin_audit_logs").insert({ actor_user_id: user.id, action: "workspace_record_archived", metadata: { record_id: id } });
  return NextResponse.json({ success: true });
 }

 return NextResponse.json({ error: "Action non prise en charge." }, { status: 400 });
}
