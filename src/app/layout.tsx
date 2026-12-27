import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteFooter from "@/components/SiteFooter";
import ActivityTracker from "@/components/ActivityTracker";

export const metadata: Metadata = {
  title: { default: "SYNORA DIGITAL", template: "%s | SYNORA DIGITAL" },
  description: "Plateforme éducative haïtienne : bibliothèque numérique, patrimoine littéraire, assistant intelligent et archives d’examens.",
  applicationName: "SYNORA DIGITAL",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SYNORA", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }]
  },
  formatDetection: { telephone: false }
};

export const viewport: Viewport = {
  themeColor: "#168bd0",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body><ActivityTracker />{children}<SiteFooter /></body>
    </html>
  );
}
