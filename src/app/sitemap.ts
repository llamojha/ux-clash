import type { MetadataRoute } from "next"
import { createClient } from "@supabase/supabase-js"

export const dynamic = "force-dynamic"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/challenges`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/leaderboard`, changeFrequency: "hourly", priority: 0.8 },
  ]

  // Public read of active challenges only; a DB failure must not break the sitemap.
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
    const { data } = await supabase
      .from("uxclash_challenges")
      .select("slug, created_at")
      .eq("active", true)
    for (const c of data ?? []) {
      entries.push({
        url: `${siteUrl}/challenge/${c.slug}`,
        lastModified: c.created_at ?? undefined,
        changeFrequency: "daily",
        priority: 0.7,
      })
    }
  } catch {
    // keep the static entries
  }
  return entries
}
