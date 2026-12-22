import LoginForm from "./login-form";
import { getAdminSession } from "@/lib/admin-session";
import { redirect } from "next/navigation";
export const dynamic="force-dynamic";
export default async function Home({searchParams}:{searchParams:Promise<{error?:string}>}){const p=await searchParams;if(await getAdminSession())redirect("/dashboard");return <LoginForm errorCode={p.error}/>;}