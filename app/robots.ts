import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/conta", "/carrinho", "/api/", "/auth/", "/redefinir-senha"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
