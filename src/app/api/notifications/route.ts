import { NextRequest,NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export async function GET(){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Connectez-vous pour consulter vos notifications."},{status:401});
 const {data,error}=await supabase.from("user_notifications").select("id,title,body,notification_type,read_at,created_at,announcement_id").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
 if(error)return NextResponse.json({error:"Impossible de charger les notifications."},{status:503});
 return NextResponse.json({items:data||[]},{headers:{"Cache-Control":"no-store"}});
}
export async function PATCH(request:NextRequest){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Connectez-vous pour continuer."},{status:401});
 try{const body=await request.json();const ids=Array.isArray(body.ids)?body.ids.filter((id:unknown)=>typeof id==="string").slice(0,100):[];const all=body.all===true;
 if(!all&&!ids.length)return NextResponse.json({error:"Aucune notification sélectionnée."},{status:400});
 let q=supabase.from("user_notifications").update({read_at:new Date().toISOString()}).eq("user_id",user.id).is("read_at",null);if(!all)q=q.in("id",ids);
 const {error}=await q;if(error)return NextResponse.json({error:"Mise à jour impossible."},{status:503});return NextResponse.json({success:true});
 }catch{return NextResponse.json({error:"Requête invalide."},{status:400});}
}