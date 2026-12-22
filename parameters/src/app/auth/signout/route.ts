import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
export async function POST(request:NextRequest){const jar=await cookies();jar.set("synora_parameters_session","",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:0});return NextResponse.redirect(new URL("/",request.url));}