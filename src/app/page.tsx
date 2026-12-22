import Link from "next/link"
import { PageShell } from "@/components/page-shell"
import { ChallengeCard } from "@/components/challenge-card"
import { Card, CardContent } from "@/components/ui/card"
import { SubmissionCard } from "@/components/submission-card"
import { SubmissionPreview } from "@/components/submission-preview"
import { LikeButton } from "@/components/like-button"
import { Zap, Calendar, Trophy, Globe, ArrowRight, Target, Code2, Heart, Swords, Users } from "lucide-react"
import { RankBadge, isPodium } from "@/components/rank-badge"
import { EmptyState } from "@/components/empty-state"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/database.types"

type Challenge = Database["public"]["Tables"]["uxclash_challenges"]["Row"]
type Submission = Database["public"]["Tables"]["uxclash_submissions"]["Row"]

export const dynamic = "force-dynamic"

async function getColumnData(
  supabase: Awaited<ReturnType<typeof createClient>>,
  challenge: Challenge | null,
  userId: string | null,
) {
  if (!challenge) return { entries: [] as Submission[], likedIds: new Set<string>() }

  const { data: subs } = await supabase
    .from("uxclash_submissions")
    .select("*")
    .eq("challenge_id", challenge.id)
    .order("social_score", { ascending: false, nullsFirst: false })
    .limit(5)

  const entries = (subs ?? []) as Submission[]

  let likedIds = new Set<string>()
  if (userId && entries.length > 0) {
    const { data: likes } = await supabase
      .from("uxclash_likes")
      .select("submission_id")
      .eq("user_id", userId)
      .in("submission_id", entries.map((s) => s.id))
    likedIds = new Set((likes ?? []).map((l) => l.submission_id))
  }

  return { entries, likedIds }
}

export default async function HomePage() {
  const supabase = await createClient()
  const now = new Date().toISOString()

  const { data: challengeData } = await supabase
    .from("uxclash_challenges")
    .select("*")
    .eq("active", true)
    .or(`starts_at.is.null,and(starts_at.lte.${now},ends_at.gte.${now})`)
    .order("created_at", { ascending: false })

  const challenges = (challengeData ?? []) as Challenge[]
  const daily = challenges.find((c) => c.type === "daily") ?? null
  const weekly = challenges.find((c) => c.type === "weekly") ?? null

  const {
    data: { user },
  } = await supabase.auth.getUser()
  const userId = user?.id ?? null

  const [dailyData, weeklyData] = await Promise.all([
    getColumnData(supabase, daily, userId),
    getColumnData(supabase, weekly, userId),
  ])

  return (
    <PageShell className="space-y-12">
      {/* Hero */}
      <section className="space-y-10 pt-12 text-center sm:pt-20">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            Diseña. Compite.
            <br />
            <span className="text-accent">Demuestra tu criterio.</span>
          </h1>
          <p className="text-muted-foreground mx-auto mt-5 max-w-xl text-lg leading-relaxed">
            Resuelve retos de interfaz con HTML + Tailwind, compite en el
            leaderboard y deja que la comunidad vote tu entry.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/challenges"
              className="bg-accent text-accent-foreground hover:shadow-[0_0_16px_rgba(74,222,128,0.3)] hover:-translate-y-0.5 active:translate-y-0 inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Ver retos
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/leaderboard"
              className="border-input hover:bg-muted inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-6 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Trophy className="size-4" aria-hidden="true" />
              Leaderboard
            </Link>
          </div>
        </div>

        <ol className="mx-auto grid max-w-3xl gap-3 text-left sm:grid-cols-3">
          {[
            { Icon: Target, title: "Elige un reto", text: "Un escenario real y un objetivo claro." },
            { Icon: Code2, title: "Codea tu UI", text: "HTML + Tailwind con preview en vivo." },
            { Icon: Heart, title: "Vota y sube", text: "Los likes de la comunidad deciden el ranking." },
          ].map(({ Icon, title, text }, i) => (
            <li key={title} className="border-border bg-card flex gap-3 rounded-xl border p-4">
              <span className="bg-accent/15 text-accent flex size-9 shrink-0 items-center justify-center rounded-lg">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold">
                  <span className="text-muted-foreground mr-1 font-mono">{i + 1}.</span>
                  {title}
                </p>
                <p className="text-muted-foreground mt-0.5 text-sm">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Two-column on desktop, stacked on mobile */}
      <section className="grid gap-8 md:grid-cols-2">
        {/* Daily column */}
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Zap className="text-accent size-5" />
            Reto diario
          </h2>
          {daily ? (
            <ChallengeCard challenge={daily} />
          ) : (
            <EmptyState
              icon={Swords}
              title="No hay reto activo"
              description="Vuelve pronto: el próximo reto está en camino."
              href="/challenges"
              cta="Ver retos anteriores"
            />
          )}
          <h2 className="mt-4 flex items-center gap-2 text-lg font-semibold">
            <Trophy className="text-accent size-5" />
            Ranking diario
          </h2>
          <RankingEntries
            entries={dailyData.entries}
            likedIds={dailyData.likedIds}
            hasChallenge={!!daily}
            viewport={daily?.viewport}
          />
        </div>

        {/* Weekly column */}
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Calendar className="text-accent size-5" />
            Reto semanal
          </h2>
          {weekly ? (
            <ChallengeCard challenge={weekly} />
          ) : (
            <EmptyState
              icon={Swords}
              title="No hay reto activo"
              description="Vuelve pronto: el próximo reto está en camino."
              href="/challenges"
              cta="Ver retos anteriores"
            />
          )}
          <h2 className="mt-4 flex items-center gap-2 text-lg font-semibold">
            <Trophy className="text-accent size-5" />
            Ranking semanal
          </h2>
          <RankingEntries
            entries={weeklyData.entries}
            likedIds={weeklyData.likedIds}
            hasChallenge={!!weekly}
            viewport={weekly?.viewport}
          />
        </div>
      </section>

      {/* Global ranking — full width */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Globe className="text-accent size-5" />
              Ranking global
            </span>
            <Link
              href="/leaderboard"
              className="text-accent inline-flex items-center gap-1 text-sm font-normal hover:underline"
            >
              Ver todo
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </span>
        </h2>

        <GlobalLeaderboard supabase={supabase} />
      </section>
    </PageShell>
  )
}

function RankingEntries({
  entries,
  likedIds,
  hasChallenge,
  viewport,
}: {
  entries: Submission[]
  likedIds: Set<string>
  hasChallenge: boolean
  viewport?: string | null
}) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title={hasChallenge ? "Aún no hay entries" : "No hay reto activo"}
        description={hasChallenge ? "Sé el primero en enviar tu diseño." : undefined}
        href="/challenges"
        cta={hasChallenge ? "Abrir el reto" : "Ver retos"}
      />
    )
  }

  return (
    <div className="space-y-3">
      {entries.map((submission, i) => (
        <div
          key={submission.id}
          className={cn("border-border flex overflow-hidden rounded-lg border transition-all hover:border-accent/50 hover:shadow-[0_0_16px_rgba(74,222,128,0.15)] hover:-translate-y-0.5", isPodium(i + 1) && "border-accent/40")}
        >
          <div className="flex w-1/2 flex-col justify-between p-4">
            <RankBadge rank={i + 1} className="self-start" />
            <div className="flex items-center gap-2">
              {submission.avatar_url && (
                <img src={submission.avatar_url} alt="" className="size-6 rounded-full" />
              )}
              <span className="truncate text-sm font-medium">
                {submission.username ?? "Anónimo"}
              </span>
            </div>
            <div className="self-end">
              <LikeButton
                submissionId={submission.id}
                initialCount={submission.social_score ?? 0}
                initialLiked={likedIds.has(submission.id)}
                size="lg"
              />
            </div>
          </div>
          <div className="w-1/2">
            <SubmissionPreview html={submission.html} css={submission.css ?? ""} viewport={viewport ?? undefined} />
          </div>
        </div>
      ))}
    </div>
  )
}

async function GlobalLeaderboard({
  supabase,
}: {
  supabase: Awaited<ReturnType<typeof createClient>>
}) {
  const { data } = await supabase
    .from("uxclash_submissions")
    .select("user_id, username, avatar_url, social_score")

  const userMap = new Map<
    string,
    { username: string | null; avatar_url: string | null; total: number }
  >()
  for (const row of data ?? []) {
    const existing = userMap.get(row.user_id)
    const score = row.social_score ?? 0
    if (existing) {
      existing.total += score
    } else {
      userMap.set(row.user_id, {
        username: row.username,
        avatar_url: row.avatar_url,
        total: score,
      })
    }
  }
  const topUsers = [...userMap.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  if (topUsers.length === 0) {
    return (
      <EmptyState
        icon={Trophy}
        title="El ranking se mostrará aquí"
        description="Envía tu primer entry y aparece en el leaderboard."
        href="/challenges"
        cta="Ver retos"
      />
    )
  }

  return (
    <Card>
      <CardContent className="space-y-2 pt-4">
        {topUsers.map((u, i) => (
          <div
            key={i}
            className={cn(
              "border-border flex items-center gap-4 rounded-lg border p-3",
              isPodium(i + 1) && "border-accent/40 bg-accent/5",
            )}
          >
            <span className="flex w-16 justify-center">
              <RankBadge rank={i + 1} />
            </span>
            {u.avatar_url && (
              <img src={u.avatar_url} alt="" className="size-6 rounded-full" />
            )}
            <span className="flex-1 truncate text-sm font-medium">
              {u.username ?? "Anónimo"}
            </span>
            <span className="text-accent font-mono text-sm font-semibold">
              {u.total}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
