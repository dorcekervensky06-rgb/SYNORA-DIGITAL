import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";

export const runtime = "nodejs";
const schema=z.object({messages:z.array(z.object({role:z.enum(["user","assistant"]),content:z.string().min(1).max(8000)})).min(1).max(20)});

export async function POST(request:NextRequest){
  const key=process.env.OPENAI_API_KEY;
  if(!key)return NextResponse.json({error:"Le service IA n’est pas encore configuré. Ajoutez OPENAI_API_KEY dans les variables serveur."},{status:503});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return NextResponse.json({error:"Format de conversation invalide."},{status:400});
    const client=new OpenAI({apiKey:key});
    const completion=await client.chat.completions.create({
      model:process.env.OPENAI_MODEL||"gpt-4o-mini",
      messages:[{role:"system",content:"Tu es SYNORA AI, un assistant pédagogique clair, rigoureux et prudent. Réponds dans la langue de l’utilisateur. N’invente pas de sources."},...parsed.data.messages],
      temperature:0.4,
      max_tokens:1200
    });
    return NextResponse.json({reply:completion.choices[0]?.message?.content??"Je n’ai pas pu produire de réponse."});
  }catch{
    return NextResponse.json({error:"Le service IA a rencontré une erreur. Réessayez plus tard."},{status:502});
  }
}
