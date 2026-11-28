import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

// Trailing slashes keep the public /providers/... and /agencies/... pages crawlable while the private
// dashboards (/provider/..., /agency/...) are excluded. The dashboards also require sign-in.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/customer/", "/provider/", "/agency/"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
