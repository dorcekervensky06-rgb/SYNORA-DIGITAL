import { createHmac,timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient,isAllowedOwner } from "@/lib/admin";
import { createAdminSession } from "@/lib/admin-session";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const origin=request.headers.get("origin");if(origin&&origin!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const secret=process.env.PARAMETERS_ADMIN_ACCESS_CODE||"";if(secret.length<12||!process.env.SUPABASE_SERVICE_ROLE_KEY)return NextResponse.json({error:"Configuration serveur incomplète."},{status:503});
 const body=await request.json().catch(()=>null) as {email?:unknown;code?:unknown}|null;
 const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";const code=typeof body?.code==="string"?body.code:"";
 const a=createHmac("sha256","synora-login-check").update(code).digest(),b=createHmac("sha256","synora-login-check").update(secret).digest();
 if(!isAllowedOwner(email)||code.length>256||!timingSafeEqual(a,b)){await new Promise(r=>setTimeout(r,700));return NextResponse.json({error:"Adresse e-mail ou code secret incorrect."},{status:401});}
 const db=createServiceRoleClient();let userId:string|null=null;
 for(let page=1;page<=20&&!userId;page++){const {data,error}=await db.auth.admin.listUsers({page,perPage:500});if(error)return NextResponse.json({error:"Vérification du compte impossible."},{status:503});const u=data.users.find(x=>x.email?.toLowerCase()===email);if(u)userId=u.id;if(data.users.length<500)break;}
 if(!userId)return NextResponse.json({error:"Aucun compte existant ne correspond à cette adresse."},{status:401});
 const {data:profile,error}=await db.from("profiles").select("role").eq("id",userId).maybeSingle();
 if(error||!profile||!["owner","admin"].includes(String(profile.role)))return NextResponse.json({error:"Ce compte ne possède pas les droits administrateur."},{status:403});
 await createAdminSession(email,userId);return NextResponse.json({success:true});
}