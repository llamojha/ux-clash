import { localizeChallenge } from "@/lib/i18n/challenges"
import { formats } from "@/lib/i18n/locale"
import { entryCount } from "@/lib/i18n/public"
import { getLocale, getMessages } from "@/lib/i18n/server"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { Heart } from "lucide-react"
import { PageShell } from "@/components/page-shell"
import { ShareButton } from "@/components/share-button"
import { SubmissionPreview } from "@/components/submission-preview"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/database.types"

type Submission = Database["public"]["Tables"]["uxclash_submissions"]["Row"]

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>
}): Promise<Metadata> {
  const t = await getMessages()
  const { username } = await params
  const decoded = decodeURIComponent(username)
  return {
    title: `${decoded} — ${t.profile}`,
    description: `${decoded} ${t.onSite} — ${t.entries}`,
  }
}

export default async function UserPage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const t = await getMessages()
  const locale = await getLocale()
  const { username } = await params
  const decoded = decodeURIComponent(username)
  const supabase = await createClient()

  const { data } = await supabase
    .from("uxclash_submissions")
    .select("*")
    .eq("username", decoded)
    .order("created_at", { ascending: false })

  const submissions = (data ?? []) as Submission[]
  if (submissions.length === 0) notFound()

  const avatar = submissions[0].avatar_url
  const totalLikes = submissions.reduce((sum, s) => sum + (s.social_score ?? 0), 0)

  const challengeIds = [...new Set(submissions.map((s) => s.challenge_id))]
  const challengeMap = new Map<string, { title: string; original: boolean; viewport: string }>()
  if (challengeIds.length > 0) {
    const { data: challenges } = await supabase
      .from("uxclash_challenges")
      .select("id, slug, title, scenario, objective, constraints, viewport, type, template_html, template_css, ends_at")
      .in("id", challengeIds)
    for (const c of challenges ?? []) {
      const { title, original } = localizeChallenge(c, locale)
      challengeMap.set(c.id, { title, original, viewport: c.viewport })
    }
  }

  return (
    <PageShell className="max-w-3xl">
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {avatar && <img src={avatar} alt="" className="size-14 rounded-full" />}
            <div>
              <h1 className="text-xl font-bold">{decoded}</h1>
              <p className="text-muted-foreground text-sm">
                {entryCount(submissions.length, locale)} · <Heart className="text-accent inline size-3.5 fill-current" /> {totalLikes}
              </p>
            </div>
          </div>
          <ShareButton url={`/user/${username}`} title={`${decoded} ${t.onSite}`} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {submissions.map((s) => {
            const challenge = challengeMap.get(s.challenge_id)
            return (
              <Link
                key={s.id}
                href={`/submission/${s.id}`}
                className="border-border overflow-hidden rounded-lg border transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <SubmissionPreview html={s.html} css={s.css ?? ""} viewport={challenge?.viewport} />
                <div className="p-3">
                  <p className="wrap-anywhere text-sm font-medium">
                    {challenge?.title ?? t.challenge}
                    {challenge?.original && ` (${t.original})`}
                  </p>
                  <div className="text-muted-foreground mt-1 flex items-center justify-between text-xs">
                    <span>{new Date(s.created_at).toLocaleDateString(formats[locale])}</span>
                    <span className="flex items-center gap-1"><Heart className="text-accent size-3 fill-current" /> {s.social_score ?? 0}</span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </PageShell>
  )
}
