import { NextRequest, NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
 const identity=await getAdminIdentity(); if(!identity)return NextResponse.json({error:"Accès administrateur requis."},{status:401});
 const supabase=createAdminSupabaseClient();
 const {data,error}=await supabase.from("announcements").select("id,title,body,status,published_at,created_at").order("created_at",{ascending:false}).limit(100);
 if(error)return NextResponse.json({error:"Impossible de charger les annonces."},{status:503});
 return NextResponse.json({items:data||[]},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:NextRequest) {
 const identity=await getAdminIdentity(); if(!identity)return NextResponse.json({error:"Accès administrateur requis."},{status:401});
 try {
  const body=await request.json(); const title=typeof body.title==="string"?body.title.trim():""; const content=typeof body.body==="string"?body.body.trim():""; const status=body.status==="published"?"published":"draft";
  if(title.length<3||title.length>180||content.length<10||content.length>12000)return NextResponse.json({error:"Titre ou message invalide."},{status:400});
  const supabase=createAdminSupabaseClient();
  const {data:item,error}=await supabase.from("announcements").insert({title,body:content,status,created_by:identity.user.id,published_at:status==="published"?new Date().toISOString():null}).select("id,title,body,status,published_at,created_at").single();
  if(error)throw error;
  let notified=0;
  if(status==="published"){
   const {data:profiles,error:profileError}=await supabase.from("profiles").select("id"); if(profileError)throw profileError;
   const recipients=(profiles||[]);
   for(let i=0;i<recipients.length;i+=400){
    const rows=recipients.slice(i,i+400).map(p=>({user_id:p.id,announcement_id:item.id,title:item.title,body:content.slice(0,1900),notification_type:"announcement"}));
    if(rows.length){const {error:insertError}=await supabase.from("user_notifications").upsert(rows,{onConflict:"user_id,announcement_id",ignoreDuplicates:true});if(insertError)throw insertError;notified+=rows.length;}
   }
  }
  return NextResponse.json({item,notified},{status:201});
 } catch(error){console.error("Announcement publish failed",error);return NextResponse.json({error:"L’annonce n’a pas pu être enregistrée."},{status:503});}
}