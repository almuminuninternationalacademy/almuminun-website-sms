import { MetadataRoute } from "next";
import { createStaticClient } from "@/lib/supabase/static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://almuminun.sch.ng";

  // Static marketing routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/admissions`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/admissions/status`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/programs`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/news`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  // Dynamic news posts
  try {
    const supabase = createStaticClient();
    const { data: posts } = await supabase
      .from("posts")
      .select("slug, published_at")
      .eq("is_published", true);

    if (posts && posts.length > 0) {
      const dynamicRoutes: MetadataRoute.Sitemap = posts.map((p) => ({
        url: `${baseUrl}/news/${p.slug}`,
        lastModified: new Date(p.published_at),
        changeFrequency: "monthly",
        priority: 0.6,
      }));
      return [...staticRoutes, ...dynamicRoutes];
    }
  } catch (err) {
    console.error("Failed to generate dynamic sitemap routes:", err);
  }

  return staticRoutes;
}
