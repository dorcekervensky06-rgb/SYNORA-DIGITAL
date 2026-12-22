import { createHmac,timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient,isAllowedOwner } from "@/lib/admin";
import { createAdminSession } from "@/lib/admin-session";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const origin=request.headers.get("origin");if(origin&&origin!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const secret=process.env.PARAMETERS_ADMIN_ACCESS_CODE||"";if(secret.length<12||!process.env.SUPABASE_SERVICE_ROLE_KEY)return NextResponse.json({error:"Configuration serveur incomplète."},{status:503});
 const body=await request.json().catch(()=>null) as {code?:unknown}|null;const code=typeof body?.code==="string"?body.code:"";
 const a=createHmac("sha256","synora-login-check").update(code).digest(),b=createHmac("sha256","synora-login-check").update(secret).digest();
 if(code.length>256||!timingSafeEqual(a,b)){await new Promise(r=>setTimeout(r,700));return NextResponse.json({error:"Code administrateur incorrect."},{status:401});}
 const owners=(process.env.PARAMETERS_OWNER_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);if(!owners.length)return NextResponse.json({error:"Aucun administrateur n’est configuré."},{status:503});
 const db=createServiceRoleClient();let authorized:{email:string;id:string}|null=null;
 for(const email of owners){let userId:string|null=null;for(let page=1;page<=20&&!userId;page++){const {data,error}=await db.auth.admin.listUsers({page,perPage:500});if(error)return NextResponse.json({error:"Vérification du compte impossible."},{status:503});const u=data.users.find(x=>x.email?.toLowerCase()===email);if(u)userId=u.id;if(data.users.length<500)break;}if(!userId)continue;const {data:profile,error}=await db.from("profiles").select("role").eq("id",userId).maybeSingle();if(!error&&profile&&["owner","admin"].includes(String(profile.role))){authorized={email,id:userId};break;}}
 if(!authorized)return NextResponse.json({error:"Aucun compte administrateur autorisé n’est configuré."},{status:403});
 await createAdminSession(authorized.email,authorized.id);return NextResponse.json({success:true});
}
