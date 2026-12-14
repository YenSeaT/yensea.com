import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://yensea.com/",
      lastModified: new Date("2026-12-14"),
      changeFrequency: "monthly",
      priority: 1.0,
    },
  ];
}
