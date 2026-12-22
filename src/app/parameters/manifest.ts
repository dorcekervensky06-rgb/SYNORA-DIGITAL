import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/parameters",
    name: "SYNORA Parameters — Espace privé",
    short_name: "Parameters",
    description: "Application privée d’administration SYNORA.",
    lang: "fr",
    start_url: "/parameters/",
    scope: "/parameters/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#071329",
    theme_color: "#102544",
    categories: ["business", "productivity"],
    prefer_related_applications: false,
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png", purpose: "any" }
    ]
  };
}
