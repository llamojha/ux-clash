import { localizeChallenge } from "@/lib/i18n/challenges"
import { formats } from "@/lib/i18n/locale"
import { entryCount } from "@/lib/i18n/public"
import { getLocale, getMessages } from "@/lib/i18n/server"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { PageShell } from "@/components/page-shell"
import { Heart } from "lucide-react"
import { LikeButton } from "@/components/like-button"
import { ShareButton } from "@/components/share-button"
import { SubmissionPreview } from "@/components/submission-preview"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/database.types"

type Submission = Database["public"]["Tables"]["uxclash_submissions"]["Row"]

export const dynamic = "force-dynamic"

export async function generateMetadata() {
  return { title: (await getMessages()).profile }
}

export default async function ProfilePage() {
  const t = await getMessages()
  const locale = await getLocale()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/")

  const username =
    user.user_metadata?.user_name || user.user_metadata?.name || t.anonymous
  const avatar = user.user_metadata?.avatar_url

  const { data } = await supabase
    .from("uxclash_submissions")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  const submissions = (data ?? []) as Submission[]
  const totalLikes = submissions.reduce((sum, s) => sum + (s.social_score ?? 0), 0)

  // Get challenge titles for each submission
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
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {avatar && (
              <img src={avatar} alt="" className="size-14 rounded-full" />
            )}
            <div>
              <h1 className="text-xl font-bold">{username}</h1>
              <p className="text-muted-foreground text-sm">
                {entryCount(submissions.length, locale)} · <Heart className="text-accent inline size-3.5 fill-current" /> {totalLikes}
              </p>
            </div>
          </div>
          <ShareButton url={`/user/${encodeURIComponent(username)}`} title={`${username} ${t.onSite}`} />
        </div>

        {/* Submissions */}
        {submissions.length > 0 ? (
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
        ) : (
          <div className="border-border rounded-lg border border-dashed p-12 text-center">
            <p className="text-muted-foreground text-sm">
              {t.noEntries}
            </p>
            <Link href="/challenges" className="text-accent mt-2 inline-flex items-center gap-1 text-sm hover:underline">
              {t.browse}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </PageShell>
  )
}
