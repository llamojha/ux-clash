import { localizeChallenge } from "@/lib/i18n/challenges"
import { getLocale, getMessages } from "@/lib/i18n/server"
import { ImageResponse } from "next/og"
import { createClient } from "@/lib/supabase/server"

export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const t = await getMessages()
  const { slug } = await params

  try {
    const supabase = await createClient()
    const { data: challenge } = await supabase
      .from("uxclash_challenges")
      .select("id, slug, title, scenario, objective, constraints, viewport, type, template_html, template_css, ends_at")
      .eq("slug", slug)
      .single()

    if (!challenge) {
      return new Response("", { status: 302, headers: { Location: "/og.png" } })
    }

    const typeBadge = challenge.type === "daily" ? t.daily : t.weekly
    const viewportBadge =
      challenge.viewport === "mobile"
        ? t.mobile
        : challenge.viewport === "desktop"
          ? t.desktop
          : t.both

    return new ImageResponse(
      (
        <div
          style={{
            background: "#09090b",
            color: "#fafafa",
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "60px 80px",
          }}
        >
          <div style={{ fontSize: 28, color: "#a1a1aa", display: "flex" }}>
            ⚡ UX Clash
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 700,
              marginTop: 24,
              display: "flex",
            }}
          >
            {localizeChallenge(challenge, await getLocale()).title}
          </div>
          <div
            style={{
              fontSize: 28,
              color: "#a1a1aa",
              marginTop: 24,
              display: "flex",
              gap: 32,
            }}
          >
            <span>{typeBadge}</span>
            <span>{viewportBadge}</span>
          </div>
        </div>
      ),
      { ...size, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
    )
  } catch {
    return new Response("", { status: 302, headers: { Location: "/og.png" } })
  }
}
