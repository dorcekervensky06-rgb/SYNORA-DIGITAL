import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/bibliotheque", "/ai", "/eritaj-litere", "/tchala-ueh", "/baccalaureat", "/actualites", "/contact", "/don", "/a-propos"],
      disallow: ["/api/", "/admin/", "/parameters", "/connexion", "/mon-espace", "/notifications", "/feedback"]
    }
  };
}
