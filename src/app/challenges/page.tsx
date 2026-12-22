import { getMessages } from "@/lib/i18n/server"
import { PageShell } from "@/components/page-shell"
import { EmptyState } from "@/components/empty-state"
import { Swords } from "lucide-react"
import { ChallengeCard } from "@/components/challenge-card"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/database.types"

type Challenge = Database["public"]["Tables"]["uxclash_challenges"]["Row"]

export const dynamic = "force-dynamic"

export async function generateMetadata() {
  return { title: (await getMessages()).challenges }
}

export default async function ChallengesPage() {
  const t = await getMessages()
  const supabase = await createClient()
  const now = new Date().toISOString()

  const { data } = await supabase
    .from("uxclash_challenges")
    .select("*")
    .eq("active", true)
    .order("starts_at", { ascending: false, nullsFirst: false })

  const all = (data ?? []) as Challenge[]

  const active = all.filter(
    (c) =>
      !c.starts_at ||
      (c.starts_at <= now && c.ends_at! >= now),
  )
  const past = all.filter(
    (c) => c.ends_at && c.ends_at < now,
  )

  return (
    <PageShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t.challenges}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {t.browseIntro}
          </p>
        </div>

        {active.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {active.map((challenge) => (
              <ChallengeCard key={challenge.id} challenge={challenge} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Swords}
            title={t.none}
            description={t.schedule}
            href="/leaderboard"
            cta={t.seeRank}
          />
        )}

        {past.length > 0 && (
          <>
            <h2 className="text-lg font-semibold pt-6">{t.past}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {past.map((challenge) => (
                <ChallengeCard key={challenge.id} challenge={challenge} />
              ))}
            </div>
          </>
        )}
      </div>
    </PageShell>
  )
}
