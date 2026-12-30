import { localizeChallenge } from "@/lib/i18n/challenges"
import { getLocale, getMessages } from "@/lib/i18n/server"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { Badge } from "@/components/ui/badge"
import { PageShell } from "@/components/page-shell"
import { CountdownTimer } from "@/components/countdown-timer"
import { ShareButton } from "@/components/share-button"
import { ChallengeSubmissions } from "@/components/challenge-submissions"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/database.types"

type Challenge = Database["public"]["Tables"]["uxclash_challenges"]["Row"]

export const dynamic = "force-dynamic"

function hasEnded(end: string | null) {
  return end !== null && new Date(end).getTime() < Date.now()
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const supabase = await createClient()
  const { data } = await supabase
    .from("uxclash_challenges")
    .select("id, slug, title, scenario, objective, constraints, viewport, type, template_html, template_css, ends_at")
    .eq("slug", slug)
    .single()
  if (!data) return {}

  const { title, scenario } = localizeChallenge(data, await getLocale())
  const description = scenario?.slice(0, 160) ?? ""
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { card: "summary_large_image", title, description },
  }
}

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const t = await getMessages()
  const { slug } = await params
  const supabase = await createClient()
  const { data } = await supabase
    .from("uxclash_challenges")
    .select("id, slug, title, scenario, objective, constraints, viewport, type, template_html, template_css, ends_at")
    .eq("slug", slug)
    .single()

  const challenge = data as Challenge | null
  if (!challenge) notFound()

  const copy = localizeChallenge(challenge, await getLocale())
  const ended = hasEnded(challenge.ends_at)

  return (
    <PageShell className="max-w-3xl">
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Badge variant="outline">
            {challenge.type === "daily" ? t.daily : t.weekly}
          </Badge>
          <Badge variant="secondary">
            {challenge.viewport === "mobile" ? t.mobile : challenge.viewport === "desktop" ? t.desktop : t.both}
          </Badge>
          {challenge.ends_at && <CountdownTimer endsAt={challenge.ends_at} />}
        </div>

        <h1 className="text-3xl font-bold tracking-tight">
          {copy.title}
        </h1>
        {copy.original && <Badge>{t.original}</Badge>}
        {copy.starter && <p className="text-muted-foreground text-sm">{copy.starter}</p>}

        <div className="space-y-4">
          <div>
            <h2 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
              {t.scenario}
            </h2>
            <p className="mt-1">{copy.scenario}</p>
          </div>

          <div>
            <h2 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
              {t.objective}
            </h2>
            <p className="mt-1">{copy.objective}</p>
          </div>

          {copy.constraints && (
            <div>
              <h2 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                {t.constraints}
              </h2>
              <p className="mt-1">{copy.constraints}</p>
            </div>
          )}
        </div>

        {ended ? (
          <Badge variant="destructive">{t.finished}</Badge>
        ) : (
          <Link
            href={`/editor/${challenge.slug}`}
            className="bg-accent text-accent-foreground hover:shadow-[0_0_16px_rgba(74,222,128,0.3)] hover:-translate-y-0.5 active:translate-y-0 inline-flex h-10 items-center justify-center rounded-xl px-6 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.edit}
          </Link>
        )}

        <ShareButton
          url={`/challenge/${challenge.slug}`}
          title={copy.original ? `(${t.original}) ${copy.title}` : copy.title}
        />
      </div>

      {/* Per-challenge leaderboard */}
      <div className="mt-12">
        <h2 className="mb-4 text-lg font-semibold">{t.entries}</h2>
        <ChallengeSubmissions challengeId={challenge.id} />
      </div>
    </PageShell>
  )
}
