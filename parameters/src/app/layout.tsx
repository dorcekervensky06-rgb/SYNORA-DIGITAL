import type { Metadata } from "next";
import "./globals.css";
import PwaRegister from "./pwa-register";
import { getAdminSession } from "@/lib/admin-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SYNORA Parameters | Centre de contrôle",
  description: "Espace administratif privé de SYNORA Digital, réservé aux administrateurs autorisés.",
  applicationName: "SYNORA Parameters",
  manifest: "/manifest.webmanifest",
  themeColor: "#080d17",
  appleWebApp: { capable: true, title: "SYNORA", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }, { url: "/icons/icon-512.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const isAdmin = Boolean(await getAdminSession());
  return (
    <html lang="fr">
      <body>
        {isAdmin && <PwaRegister />}
        {children}
        {isAdmin && <footer className="pwa-footer"><span>© SYNORA Parameters — Espace administratif sécurisé</span></footer>}
      </body>
    </html>
  );
}
