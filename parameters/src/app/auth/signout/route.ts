import { NextResponse, type NextRequest } from "next/server";
import { clearAdminSession } from "@/lib/admin-session";

export async function POST(request: NextRequest) {
  await clearAdminSession();
  return NextResponse.redirect(new URL("/", request.url));
}
