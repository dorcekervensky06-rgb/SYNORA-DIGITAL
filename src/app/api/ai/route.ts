import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const schema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(8000)
  })).min(1).max(20),
  conversationId: z.string().uuid().nullable().optional()
});

export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Connectez-vous pour consulter votre historique." }, { status: 401 });
    }

    const conversationId = request.nextUrl.searchParams.get("id");

    if (conversationId) {
      const { data: conversation, error: conversationError } = await supabase
        .from("conversations")
        .select("id,title")
        .eq("id", conversationId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (conversationError || !conversation) {
        return NextResponse.json({ error: "Cette conversation est introuvable." }, { status: 404 });
      }

      const { data: messages, error: messagesError } = await supabase
        .from("messages")
        .select("id,role,content,created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(40);

      if (messagesError) {
        return NextResponse.json({ error: "Impossible de charger les messages." }, { status: 503 });
      }

      return NextResponse.json({ conversation, messages: messages ?? [] });
    }

    const { data: conversations, error } = await supabase
      .from("conversations")
      .select("id,title,updated_at")
      .eq("user_id", user.id)
      .eq("module", "ai")
      .order("updated_at", { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ error: "Impossible de consulter votre historique." }, { status: 503 });
    }

    return NextResponse.json({ conversations: conversations ?? [] });
  } catch {
    return NextResponse.json({ error: "Connectez-vous pour consulter votre historique." }, { status: 401 });
  }
}

export async function POST(request: NextRequest) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Le service IA n’est pas encore configuré. Ajoutez OPENAI_API_KEY dans les variables serveur de Netlify." },
      { status: 503 }
    );
  }

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Format de conversation invalide." }, { status: 400 });
    }

    const client = new OpenAI({ apiKey: key });
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: "Tu es SYNORA AI, un assistant pédagogique clair, rigoureux et prudent. Réponds dans la langue de l’utilisateur. N’invente pas de sources." },
        ...parsed.data.messages
      ],
      temperature: 0.4,
      max_tokens: 1200
    });

    const reply = completion.choices[0]?.message?.content ?? "Je n’ai pas pu produire de réponse.";
    let conversationId: string | null = parsed.data.conversationId ?? null;

    // Save conversations only for the authenticated owner. Anonymous use remains possible.
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const supabase = await createSupabaseServerClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
          if (conversationId) {
            const { data: ownedConversation } = await supabase
              .from("conversations")
              .select("id")
              .eq("id", conversationId)
              .eq("user_id", user.id)
              .maybeSingle();
            if (!ownedConversation) conversationId = null;
          }

          if (!conversationId) {
            const firstQuestion = parsed.data.messages.find(message => message.role === "user")?.content ?? "Nouvelle conversation";
            const { data: conversation } = await supabase
              .from("conversations")
              .insert({ user_id: user.id, title: firstQuestion.slice(0, 90), module: "ai" })
              .select("id")
              .single();
            conversationId = conversation?.id ?? null;
          }

          if (conversationId) {
            const latestUserMessage = [...parsed.data.messages].reverse().find(message => message.role === "user");
            if (latestUserMessage) {
              await supabase.from("messages").insert([
                { conversation_id: conversationId, role: "user", content: latestUserMessage.content },
                { conversation_id: conversationId, role: "assistant", content: reply }
              ]);
              await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
            }
          }
        }
      } catch {
        // A database/session issue must not prevent the AI response from being returned.
      }
    }

    return NextResponse.json({ reply, conversationId });
  } catch {
    return NextResponse.json(
      { error: "Le service IA a rencontré une erreur. Vérifiez votre configuration puis réessayez." },
      { status: 502 }
    );
  }
}
