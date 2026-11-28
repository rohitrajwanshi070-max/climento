import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

// Static entries only for now. Category, provider, agency and service URLs are added with the marketplace pages.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE.url, changeFrequency: "weekly", priority: 1 }];
}
