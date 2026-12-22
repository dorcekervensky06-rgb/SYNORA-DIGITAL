import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ParametersPwa from "@/components/ParametersPwa";

export const metadata: Metadata = {
  title: "SYNORA Parameters",
  description: "Espace privé de contrôle et d’administration SYNORA.",
  manifest: "/parameters/manifest.webmanifest",
  robots: { index: false, follow: false, nocache: true },
  applicationName: "SYNORA Parameters",
  appleWebApp: { capable: true, title: "Parameters", statusBarStyle: "black-translucent" },
};

export default async function ParametersLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/parameters");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !["admin", "owner"].includes(profile.role)) redirect("/");

  return <>{children}<ParametersPwa /></>;
}
