import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const imageDataUrl = z.string()
  .max(4_200_000)
  .regex(/^data:image\/(png|jpeg|webp|gif);base64,/i, "Format d’image non pris en charge.");

const userContent = z.union([
  z.string().min(1).max(8000),
  z.array(z.discriminatedUnion("type", [
    z.object({ type: z.literal("text"), text: z.string().min(1).max(8000) }),
    z.object({
      type: z.literal("image_url"),
      image_url: z.object({
        url: imageDataUrl,
        detail: z.enum(["auto", "low", "high"]).optional()
      })
    })
  ])).min(1).max(2)
]);

const schema = z.object({
  messages: z.array(z.union([
    z.object({ role: z.literal("user"), content: userContent }),
    z.object({ role: z.literal("assistant"), content: z.string().min(1).max(8000) })
  ])).min(1).max(20),
  conversationId: z.string().uuid().nullable().optional()
}).refine(data => data.messages.reduce((count, message) =>
  count + (message.role === "user" && Array.isArray(message.content)
    ? message.content.filter(part => part.type === "image_url").length
    : 0), 0) <= 1, "Une seule image peut être conservée dans une conversation.");

function messageText(content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail?: "auto" | "low" | "high" } }>) {
  if (typeof content === "string") return content;
  return content.filter((part): part is { type: "text"; text: string } => part.type === "text")
    .map(part => part.text).join(" ").trim() || "[Image jointe]";
}

export async function POST(request: NextRequest) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Le service IA n’est pas encore configuré. Ajoutez OPENAI_API_KEY dans les variables serveur." },
      { status: 503 }
    );
  }

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Conversation invalide. Joignez une seule image PNG, JPEG, WEBP ou GIF de 3 Mo maximum." }, { status: 400 });
    }

    const containsImage = parsed.data.messages.some(message =>
      message.role === "user" && Array.isArray(message.content) &&
      message.content.some(part => part.type === "image_url")
    );
    const client = new OpenAI({ apiKey: key });
    const completion = await client.chat.completions.create({
      model: containsImage
        ? (process.env.OPENAI_VISION_MODEL || "gpt-4o-mini")
        : (process.env.OPENAI_MODEL || "gpt-4o-mini"),
      messages: [
        { role: "system", content: "Tu es SYNORA AI, un assistant pédagogique clair, rigoureux et prudent. Tu peux analyser les images envoyées : décrire leur contenu, lire les textes visibles (OCR), expliquer les graphiques, tableaux, cartes et documents. Signale toute partie illisible et n’invente jamais ce qui n’est pas visible. Réponds dans la langue de l’utilisateur. N’invente pas de sources." },
        ...parsed.data.messages
      ],
      temperature: 0.4,
      max_tokens: 1200
    });

    const reply = completion.choices[0]?.message?.content ?? "Je n’ai pas pu produire de réponse.";
    let conversationId: string | null = parsed.data.conversationId ?? null;

    // Persist text only: never store large image data URLs in the messages table.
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
            const firstUserMessage = parsed.data.messages.find(message => message.role === "user");
            const firstQuestion = firstUserMessage ? messageText(firstUserMessage.content) : "Nouvelle conversation";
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
                { conversation_id: conversationId, role: "user", content: messageText(latestUserMessage.content) },
                { conversation_id: conversationId, role: "assistant", content: reply }
              ]);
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
      { error: "Le service IA a rencontré une erreur. Réessayez plus tard." },
      { status: 502 }
    );
  }
}