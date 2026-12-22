import { redirect } from "next/navigation";
import LoginForm from "../login-form";
import { getAdminSession } from "@/lib/admin-session";

export const dynamic = "force-dynamic";

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  if (await getAdminSession()) redirect("/dashboard");
  return <LoginForm errorCode={params.error} />;
}
