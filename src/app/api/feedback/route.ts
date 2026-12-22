import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recipient = "synoradigital509@gmail.com";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character] || character);
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Connectez-vous pour envoyer un retour." }, { status: 401 });
    }

    const body = await request.json();
    const type = typeof body.feedback_type === "string" ? body.feedback_type : "other";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const allowedTypes = ["suggestion", "complaint", "bug", "content", "other"];
    if (!allowedTypes.includes(type) || subject.length < 3 || subject.length > 160 || message.length < 10 || message.length > 5000) {
      return NextResponse.json({ error: "Vérifiez le type, le sujet et la description du retour." }, { status: 400 });
    }

    const { data: item, error } = await supabase.from("user_feedback").insert({
      user_id: user.id, feedback_type: type, subject, message
    }).select("id,created_at").single();
    if (error) throw error;

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) {
      return NextResponse.json({ ok: true, emailSent: false, id: item.id }, { status: 202 });
    }

    const html = [
      "<h2>Nouveau retour SYNORA DIGITAL</h2>",
      "<p><b>Type :</b> " + escapeHtml(type) + "</p>",
      "<p><b>Sujet :</b> " + escapeHtml(subject) + "</p>",
      "<p><b>Utilisateur :</b> " + escapeHtml(user.email || user.id) + "</p>",
      "<p><b>Date :</b> " + escapeHtml(item.created_at) + "</p>",
      "<p><b>Message :</b></p><p>" + escapeHtml(message).replace(/\n/g, "<br>") + "</p>",
      "<p><b>Identifiant :</b> " + escapeHtml(item.id) + "</p>"
    ].join("");

    const mailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: "SYNORA — " + subject,
        html,
        reply_to: user.email || undefined
      })
    });
    if (!mailResponse.ok) {
      console.error("SYNORA feedback email failed:", mailResponse.status, await mailResponse.text());
      return NextResponse.json({ ok: true, emailSent: false, id: item.id }, { status: 202 });
    }
    return NextResponse.json({ ok: true, emailSent: true, id: item.id }, { status: 201 });
  } catch (error) {
    console.error("SYNORA feedback POST failed:", error);
    return NextResponse.json({ error: "Impossible d’enregistrer le retour. Réessayez." }, { status: 503 });
  }
}
