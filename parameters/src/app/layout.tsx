import type { Metadata } from "next";
import "./globals.css";
import PwaRegister from "./pwa-register";

export const metadata: Metadata = {
  title: "SYNORA Parameters | Control Center",
  description: "Portail public de consultation et de fréquentation de SYNORA Parameters.",
  applicationName: "SYNORA Parameters",
  manifest: "/manifest.webmanifest",
  themeColor: "#080d17",
  appleWebApp: { capable: true, title: "SYNORA", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }, { url: "/icons/icon-512.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body><PwaRegister />{children}<footer className="pwa-footer"><span>© SYNORA Parameters — Control Center</span><a href="/manifest.webmanifest">Application installable</a></footer></body></html>;
}